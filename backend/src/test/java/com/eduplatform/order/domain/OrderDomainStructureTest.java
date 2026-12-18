package com.eduplatform.order.domain;

import com.eduplatform.order.domain.statemachine.OrderStateMachine;
import org.junit.jupiter.api.Test;

import java.io.DataInputStream;
import java.io.InputStream;
import java.net.URISyntaxException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.List;
import java.util.stream.Stream;

import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertTrue;

/**
 * Structural guard: the order domain must stay pure — no Spring, DAO/web, SQL, or system-clock
 * dependencies. Scans the compiled bytecode constant pool of every domain class (spec 9.8 / 13.2).
 */
class OrderDomainStructureTest {

    private static final List<String> FORBIDDEN = List.of(
            "org/springframework",
            "org/mybatis",
            "jakarta/servlet",
            "javax/servlet",
            "java/sql",
            "javax/sql",
            "java/time/Clock",
            "java/util/Date",
            "java/lang/System",
            "com/eduplatform/controller",
            "com/eduplatform/dao",
            "com/eduplatform/mapper",
            "com/eduplatform/web"
    );

    @Test
    void domainBytecodeHasNoForbiddenDependencies() throws Exception {
        Path domainRoot = domainClassesRoot();
        assertNotNull(domainRoot, "domain classes root must be resolvable");
        assertTrue(Files.isDirectory(domainRoot), "domain classes not found at " + domainRoot);

        List<Path> classes;
        try (Stream<Path> walk = Files.walk(domainRoot)) {
            classes = walk.filter(p -> p.toString().endsWith(".class")).sorted().toList();
        }
        assertFalse(classes.isEmpty(), "no domain classes compiled");

        for (Path classFile : classes) {
            List<String> constants = constantPoolUtf8(classFile);
            String location = domainRoot.relativize(classFile).toString();
            for (String forbidden : FORBIDDEN) {
                assertFalse(constants.stream().anyMatch(c -> c.contains(forbidden)),
                        location + " must not reference " + forbidden);
            }
        }
    }

    @Test
    void allExpectedDomainTypesAreCompiled() throws Exception {
        // Names below are package-qualified, so resolve them against the classes root,
        // not the domain sub-root used by the bytecode scan.
        Path root = classesRoot();
        assertNotNull(root);
        for (String name : List.of(
                "com/eduplatform/order/domain/enums/OrderStatus.class",
                "com/eduplatform/order/domain/enums/VipLevel.class",
                "com/eduplatform/order/domain/enums/PriceRule.class",
                "com/eduplatform/order/domain/enums/OrderEvent.class",
                "com/eduplatform/order/domain/exception/InvalidPriceConfigException.class",
                "com/eduplatform/order/domain/exception/AmountOverflowException.class",
                "com/eduplatform/order/domain/exception/OrderStateTransitionInvalidException.class",
                "com/eduplatform/order/domain/policy/PriceInput.class",
                "com/eduplatform/order/domain/policy/PriceSnapshot.class",
                "com/eduplatform/order/domain/policy/PriceCalculator.class",
                "com/eduplatform/order/domain/policy/RefundContext.class",
                "com/eduplatform/order/domain/policy/RefundDecision.class",
                "com/eduplatform/order/domain/policy/RefundEligibilityPolicy.class",
                "com/eduplatform/order/domain/statemachine/OrderStateMachine.class")) {
            assertTrue(Files.exists(root.resolve(name)), "missing compiled type: " + name);
        }
    }

    private static Path classesRoot() throws URISyntaxException {
        return Path.of(OrderStateMachine.class.getProtectionDomain()
                .getCodeSource().getLocation().toURI());
    }

    private static Path domainClassesRoot() throws URISyntaxException {
        return classesRoot().resolve("com/eduplatform/order/domain");
    }

    /** Reads UTF8 entries from a class constant pool without requiring any bytecode library. */
    private static List<String> constantPoolUtf8(Path classFile) throws Exception {
        List<String> result = new ArrayList<>();
        try (InputStream in = Files.newInputStream(classFile); DataInputStream data = new DataInputStream(in)) {
            if (data.readInt() != 0xCAFEBABE) throw new IllegalStateException("not a class file: " + classFile);
            data.readUnsignedShort(); // minor
            data.readUnsignedShort(); // major
            int count = data.readUnsignedShort();
            for (int i = 1; i < count; i++) {
                int tag = data.readUnsignedByte();
                switch (tag) {
                    case 1 -> result.add(data.readUTF());
                    case 7, 8, 16, 19, 20 -> data.skipNBytes(2);
                    case 15 -> data.skipNBytes(3);
                    case 3, 4, 9, 10, 11, 12, 17, 18 -> data.skipNBytes(4);
                    case 5, 6 -> { data.skipNBytes(8); i++; } // long/double occupy two slots
                    default -> throw new IllegalStateException("unknown constant pool tag " + tag + " in " + classFile);
                }
            }
        }
        return result;
    }
}
