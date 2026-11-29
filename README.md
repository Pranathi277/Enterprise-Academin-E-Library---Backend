# PS038 — Enterprise Academic E-Library & Digital Resource Circulation System

**Course:** `24SDCS03A - SOA PROGRAMMING AND MICROSERVICES`  
**Team:** `PS38-S-54-04` (Indla Suvarna Pranathi, Kallam Tanmayi, Maddukuri Nakshatra)  
**Architecture:** Spring Cloud Microservices + Netflix Eureka + Spring Cloud API Gateway (WebFlux) + PostgreSQL + React/TypeScript/Tailwind CSS + Docker + Terraform (AWS ECS Fargate & RDS)

---

## 1. System Architecture

```mermaid
flowchart LR
    UI["React + Vite SPA\n(Nginx / :5173)"] -->|/api/*| GW["Spring Cloud API Gateway\n(:8080)\nJWT Edge Filter + Correlation ID"]
    GW -->|/auth/**| AUTH["Auth Service (:8090)\nPostgreSQL: auth_db"]
    GW -->|/books/**| BOOK["Book Service (:8081)\nPostgreSQL: book_db"]
    GW -->|/borrows/** & /reservations/**| BORROW["Borrow Service (:8082)\nPostgreSQL: borrow_db"]
    GW -->|/fines/**| FINE["Fine Service (:8083)\nPostgreSQL: fine_db"]
    BORROW -->|LoadBalanced RestClient| BOOK
    BORROW -->|LoadBalanced RestClient| FINE
    GW -.->|Discovery| EUREKA["Eureka Server (:8761)"]
    AUTH -.->|Register| EUREKA
    BOOK -.->|Register| EUREKA
    BORROW -.->|Register| EUREKA
    FINE -.->|Register| EUREKA
```

---

## 2. Microservices & Registered Gateway Routes

All microservices register dynamically with **Netflix Eureka (`:8761`)** and are routed through **Spring Cloud API Gateway (`:8080`)**:

| Service | Port | Database | Gateway Routes | Key Responsibilities |
|---|---|---|---|---|
| `eureka-server` | `8761` | — | — | Service Registry & Health Discovery |
| `api-gateway` | `8080` | — | `/gateway/services`, `/actuator/gateway/routes` | JWT Edge Validation, `X-Correlation-Id` tracing, CORS, Load-Balanced Routing |
| `auth-service` | `8090` | `auth_db` | `/auth/**` | BCrypt auth, HMAC-SHA256 JWT issuance, RBAC (`USER`, `ADMIN`) |
| `book-service` | `8081` | `book_db` | `/books`, `/books/**` | Catalog CRUD, stock decrement/restock, ISBN/format/category metadata |
| `borrow-service` | `8082` | `borrow_db` | `/borrows/**`, `/reservations/**` | Saga-compensated checkout, +7d renewals, FIFO waitlist holds |
| `fine-service` | `8083` | `fine_db` | `/fines/**` | Automated overdue penalty calculation ($10/day after 7 days), pay/waive |
| `frontend` | `5173` / `80` | — | `/api/*` proxy | Role-aware Academic Portal, Citation Export, RBAC Probe |

---

## 3. Review-3 New Features & Cross-Service Integration

1. **Smart FIFO Waitlist & Reservation Holds (`borrow-service` + `book-service` + `api-gateway` + `frontend`)**
   - When `availableCopies == 0`, scholars join a FIFO reservation queue (`POST /reservations?userId=&bookId=`).
   - Returning a copy (`POST /borrows/{borrowId}/return`) automatically promotes the earliest `PENDING` reservation to `READY_FOR_PICKUP` with a 48-hour hold window.
   - Scholars claim ready holds in one click (`POST /reservations/{id}/claim`), converting them into active loans.
2. **Policy-Checked Loan Renewal Engine (`borrow-service` <-> `fine-service`)**
   - Scholars can renew an active loan once for +7 days (`POST /borrows/{borrowId}/renew`).
   - Cross-service verification blocks renewal if the user has any `UNPAID` fines in `fine-service` or if another scholar is waiting in the reservation queue.
3. **Academic Metadata & One-Click Citation Export (`book-service` + `frontend`)**
   - Enriched catalog entries (`isbn`, `category`, `digitalFormat`, `publicationYear`) with instant **APA 7th Edition** and **BibTeX** citation export.
4. **Live Gateway Service Mesh Diagnostics (`GET /gateway/services`)**
   - Real-time Eureka service instance and route inspection consumed by the Admin Dashboard.

---

## 4. Running Locally

### Option A: Local Maven + Vite Stack
1. Ensure PostgreSQL (`localhost:5432`) has `auth_db`, `book_db`, `borrow_db`, `fine_db`.
2. Start all services cleanly:
   ```bat
   start-all-services.bat
   ```
3. Run the end-to-end API Gateway verification suite:
   ```powershell
   powershell -ExecutionPolicy Bypass -File test-api-flow.ps1
   ```

### Option B: Docker Compose (Full Containerized Stack)
```bash
docker compose up --build -d
```
- **Frontend UI:** `http://localhost` (proxies `/api/*` to API Gateway)
- **API Gateway:** `http://localhost:8080`
- **Eureka Dashboard:** `http://localhost:8761`

---

## 5. Cloud Infrastructure (Terraform IaC — `infra/terraform/`)

The `infra/terraform/` directory provisions production AWS infrastructure:
- VPC with public & private subnets, Internet Gateway, and Security Groups
- Managed **Amazon RDS PostgreSQL 16** instance (`auth_db`, `book_db`, `borrow_db`, `fine_db`)
- **Application Load Balancer (ALB)** routing HTTP `:80` (Frontend) and `:8080` (API Gateway)
- **AWS ECS Fargate** cluster + AWS Cloud Map service discovery + CloudWatch Logs for all 6 microservices + frontend

```bash
cd infra/terraform
cp terraform.tfvars.example terraform.tfvars
terraform init
terraform plan
terraform apply
```

---

## 6. Testing & Code Quality

Run unit & integration tests across all 6 Spring Boot services:
```powershell
foreach ($s in @('eureka-server','api-gateway','auth-service','book-service','borrow-service','fine-service')) {
  Push-Location $s; mvn test; Pop-Location
}
```
Build & type-check the React + TypeScript frontend:
```bash
cd frontend && npm run build
```

---

## 7. Team `PS38-S-54-04` Technical Viva Summary

- **Indla Suvarna Pranathi:** API Gateway (`WebFlux`, `JwtGatewayFilter`, `CorrelationIdFilter`, `GatewayRegistryController`), Eureka Service Discovery, Docker Compose & Terraform IaC.
- **Kallam Tanmayi:** Auth Service (`BCrypt`, JWT claims, RBAC), Fine Service (automated overdue assessment, pay/waive ledger & summary analytics), Integration Testing.
- **Maddukuri Nakshatra:** Book Service (catalog metadata, stock operations), Borrow Service (Saga checkout compensation, Loan Renewal Engine, FIFO Waitlist Reservations), React + TypeScript Frontend UI.
