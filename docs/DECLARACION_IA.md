# Declaración de uso de inteligencia artificial

Proyecto Final ISW-621 · EventHub
Integrantes: Daniela Rojas Chaves · Brandon Prado Mora · Luis Carlos Jiménez Rodríguez

## 1. Herramienta utilizada

**Claude**, asistente de inteligencia artificial de Anthropic, usado desde claude.ai dentro de un proyecto del equipo. Se usó durante todo el desarrollo, del 1 al 9 de diciembre de 2026.

## 2. En qué se usó

La IA contribuyó de forma **significativa** al proyecto:

| Área | Qué hizo la IA |
|---|---|
| Análisis del enunciado | Resumió los requisitos, identificó ambigüedades y redactó las preguntas para el profesor. Propuso un plan de 14 etapas. |
| Diseño | Propuso la arquitectura en capas, el modelo de datos, los índices, la estrategia contra la sobreventa (operación atómica + transacción) y el diseño de la parte serverless. |
| Código | Generó el código del backend, de las funciones serverless, del frontend y de las pruebas automatizadas, entregado por etapas en guías archivo por archivo. |
| Guías | Escribió guías paso a paso: instalación, configuración de AWS, Atlas, Google y Render, comandos, commits y capturas de evidencia. |
| Depuración | Ayudó a diagnosticar errores a partir de capturas de pantalla, por ejemplo rutas que devolvían 404, una cadena de conexión duplicada en un `.env` y un token viejo en Swagger. |
| Documentación | Redactó el borrador del README, de la documentación técnica y de esta declaración. |

## 3. Qué hizo el equipo

| Actividad | Responsable |
|---|---|
| Crear y configurar las cuentas: AWS (IAM, S3, SES, Lambda), MongoDB Atlas, Google Cloud (OAuth) y Render | Daniela Rojas Chaves |
| Copiar cada archivo al proyecto, ejecutar las pruebas en su PC y corregir lo que fallaba | Daniela Rojas Chaves |
| Desplegar la función serverless, el backend y el frontend | Daniela Rojas Chaves |
| Tomar las decisiones de diseño que el enunciado dejaba abiertas (ver sección 4) | Daniela Rojas Chaves |
| Probar el sistema manualmente con cada rol y tomar las capturas de evidencia | Brandon Prado, Luis Carlos Jimenez y Daniela Rojas |
| Diagramas y revisión de la documentación | Luis Carlos Jimenez |
| Commits y control de versiones | Brandon Prado Mora |

## 4. Decisiones que tomó el equipo

La IA propuso alternativas y el equipo eligió. Por ejemplo:

- **Subida de imágenes:** a través del backend hacia S3 privado, "como indica el enunciado".
- **Quién puede calificar:** solo quien asistió, es decir, con la entrada validada en el acceso.
- **Proveedor cloud:** AWS (Lambda, API Gateway, S3, EventBridge, SES).
- **Formato de trabajo:** archivo por archivo, entendiendo cada etapa antes de seguir.
- [COMPLETAR con otras decisiones propias]

## 5. Cómo se verificó lo generado

- **110 pruebas automatizadas** (Jest + Supertest) que se ejecutaron en la PC del equipo contra una base de pruebas en Atlas. Incluyen pruebas de concurrencia: 10 reservaciones simultáneas por 1 espacio, y 5 validaciones simultáneas de la misma entrada.
- Pruebas manuales de cada flujo con cuentas de cada rol, en local y en la URL pública.
- Verificación en AWS: archivos en S3, correos recibidos, ejecución automática del cron en los registros de CloudWatch.
- Cuando algo no funcionaba en nuestras PC, se reportó el error y se corrigió hasta que pasó.

## 6. Comprensión del código

Cada guía incluyó una sección **"Cómo lo explico en la defensa"**. Los tres integrantes estudiamos el proyecto completo para poder explicar y modificar cualquier módulo en la defensa individual, porque cada uno responde por todo el sistema.

[COMPLETAR: si quieren, agreguen qué partes estudió o explicó cada uno.]

## 7. Limitaciones y responsabilidad

La IA puede equivocarse: durante el proyecto hubo errores en el código propuesto que se detectaron al ejecutar las pruebas y se corrigieron. El equipo es responsable del resultado entregado.