import org.flywaydb.core.Flyway;
import org.junit.jupiter.api.Test;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;
class MigrationIT {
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
        db.validate();
        assertEquals(0, db.migrate().migrationsExecuted);
    }
}
