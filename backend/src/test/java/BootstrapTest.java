import org.junit.jupiter.api.Test;
import static org.junit.jupiter.api.Assertions.assertTrue;
class BootstrapTest { @Test void entry() { assertTrue(com.eduplatform.Application.class.isAnnotationPresent(org.springframework.boot.autoconfigure.SpringBootApplication.class)); } }
