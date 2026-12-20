# Build em duas etapas: o JDK só existe na primeira; a imagem final leva só o JRE e o jar.
FROM eclipse-temurin:25-jdk AS build
WORKDIR /app
COPY gradlew settings.gradle.kts build.gradle.kts ./
COPY gradle gradle
RUN ./gradlew --no-daemon dependencies > /dev/null
COPY src src
RUN ./gradlew --no-daemon bootJar -x test

FROM eclipse-temurin:25-jre
WORKDIR /app
RUN useradd --system --uid 1001 agenda
COPY --from=build /app/build/libs/agenda-api-*.jar app.jar
USER agenda
EXPOSE 8090
ENTRYPOINT ["java", "-jar", "app.jar"]
