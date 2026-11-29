
FROM maven:3.9.9-eclipse-temurin-21 AS builder

WORKDIR /app

RUN apt-get update && apt-get install -y ca-certificates \
    && update-ca-certificates

COPY pom.xml .
COPY src ./src

RUN mvn clean package -DskipTests -B

FROM eclipse-temurin:21-jre

WORKDIR /app

RUN apt-get update && apt-get install -y curl \
    && rm -rf /var/lib/apt/lists/*

COPY --from=builder /app/target/*.jar app.jar

EXPOSE 8761

ENTRYPOINT ["java", "-jar", "app.jar"]
