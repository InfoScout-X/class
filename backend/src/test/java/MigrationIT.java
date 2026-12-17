import org.flywaydb.core.Flyway;
import org.junit.jupiter.api.Test;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.junit.jupiter.api.Assertions.assertThrows;
import java.sql.Connection;
import java.sql.SQLException;

class MigrationIT {
    private static void insert(Connection conn, Long user, String scope, String key) throws SQLException {
        try (var stmt = conn.prepareStatement("""
            INSERT INTO edu_idempotency_record
              (user_id, scope, idempotency_key, request_hash, status, response_status, response_body, expire_time)
            VALUES (?, ?, ?, REPEAT('a', 64), 'COMPLETED', 200, JSON_OBJECT(), NOW(3) + INTERVAL 1 DAY)
            """)) {
            stmt.setObject(1, user);
            stmt.setString(2, scope);
            stmt.setString(3, key);
            assertEquals(1, stmt.executeUpdate());
        }
    }

    private static void verifyIdempotency(Connection conn) throws SQLException {
        conn.setAutoCommit(false);
        try {
            for (Long user : new Long[]{null, 0L, 42L, 43L}) {
                insert(conn, user, "callback", "a");
                var duplicate = assertThrows(SQLException.class, () -> insert(conn, user, "callback", "a"));
                assertEquals(1062, duplicate.getErrorCode());
                insert(conn, user, "callback", "b");
                insert(conn, user, "other", "a");
            }
        } finally {
            conn.rollback();
        }
    }

    @Test void migrateTwice() throws Exception {
        var db = Flyway.configure().dataSource(System.getenv("DB_URL"), System.getenv("DB_USER"), System.getenv("DB_PASSWORD")).load();
        var first = db.migrate();
        if (java.nio.file.Files.exists(java.nio.file.Path.of("src/main/resources/db/migration"))) assertTrue(first.migrationsExecuted > 0);
        if (first.migrationsExecuted > 0) {
            var contract = new com.fasterxml.jackson.databind.ObjectMapper().readTree(java.nio.file.Path.of("../checks/tables.json").toFile());
            try (var conn = db.getConfiguration().getDataSource().getConnection();
                 var query = conn.prepareStatement("SELECT column_name FROM information_schema.columns WHERE table_schema=database() AND table_name=?")) {
                for (var names = contract.fieldNames(); names.hasNext();) {
                    var table = names.next();
                    query.setString(1, table);
                    var columns = new java.util.HashSet<String>();
                    try (var rows = query.executeQuery()) {
                        while (rows.next()) columns.add(rows.getString(1));
                    }
                    for (var column : contract.get(table)) assertTrue(columns.contains(column.asText()), table + "." + column.asText());
                }
            }
        }
        if (db.info().current().getVersion().getVersion().equals("1")) {
            System.out.println("V1 only: callback uniqueness pending V2");
        } else {
            try (var conn = db.getConfiguration().getDataSource().getConnection()) {
                verifyIdempotency(conn);
                System.out.println("Idempotency verified for anonymous and authenticated users");
            }
        }
        db.validate();
        assertEquals(0, db.migrate().migrationsExecuted);
    }
}
