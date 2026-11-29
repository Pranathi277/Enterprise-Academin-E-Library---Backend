
FROM maven:3.9.9-eclipse-temurin-21 AS builder

WORKDIR /app

# Install and update trusted CA certificates
RUN apt-get update && apt-get install -y ca-certificates \
    && update-ca-certificates

COPY pom.xml .
RUN mvn dependency:go-offline -B

COPY src ./src
RUN mvn clean package -DskipTests -B

FROM eclipse-temurin:21-jre
WORKDIR /app

RUN apt-get update && apt-get install -y curl \
    && rm -rf /var/lib/apt/lists/*

COPY --from=builder /app/target/*.jar app.jar

EXPOSE 8080
ENTRYPOINT ["java", "-jar", "app.jar"]
