# E-Invoice Backend — Microservices Architecture

![NestJS](https://img.shields.io/badge/NestJS-E0234E?style=for-the-badge&logo=nestjs&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?style=for-the-badge&logo=typescript&logoColor=white)
![Nx](https://img.shields.io/badge/Nx-143055?style=for-the-badge&logo=nx&logoColor=white)
![Docker](https://img.shields.io/badge/Docker-2496ED?style=for-the-badge&logo=docker&logoColor=white)
![Kafka](https://img.shields.io/badge/Apache%20Kafka-231F20?style=for-the-badge&logo=apache-kafka&logoColor=white)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-4169E1?style=for-the-badge&logo=postgresql&logoColor=white)
![MongoDB](https://img.shields.io/badge/MongoDB-47A248?style=for-the-badge&logo=mongodb&logoColor=white)
![Redis](https://img.shields.io/badge/Redis-DC382D?style=for-the-badge&logo=redis&logoColor=white)
![Grafana](https://img.shields.io/badge/Grafana-F46800?style=for-the-badge&logo=grafana&logoColor=white)
![Prometheus](https://img.shields.io/badge/Prometheus-E6522C?style=for-the-badge&logo=prometheus&logoColor=white)

---

## 📋 Tổng Quan Dự Án

**E-Invoice Backend** là hệ thống quản lý và phát hành hóa đơn điện tử (E-Invoice) được xây dựng theo kiến trúc **Microservices** trên nền tảng **NestJS** và **Nx Monorepo**.

Hệ thống hỗ trợ trọn vẹn quy trình nghiệp vụ hóa đơn điện tử:

- Quản lý người dùng, vai trò (RBAC) và xác thực tập trung qua **Keycloak** (OAuth2/OIDC, JWT)
- Quản lý danh mục sản phẩm/dịch vụ và vòng đời hóa đơn điện tử
- Tự động kết xuất file hóa đơn **PDF**, lưu trữ chứng từ lên **Cloudinary** và gửi email thông báo bất đồng bộ qua **Apache Kafka**
- Tích hợp thanh toán trực tuyến và xử lý webhook qua **Stripe**
- Giám sát hệ thống phân tán toàn diện (**Observability**) với Logging (**Pino + Loki + Promtail**), Metrics (**Prometheus + Grafana**) và Distributed Tracing (**OpenTelemetry + Tempo**)

---

## 🏗️ Kiến Trúc Hệ Thống

### 🔷 Sơ Đồ Tổng Quan

```mermaid
graph TB
    Client[Client Applications]

    subgraph "API Gateway Layer"
        BFF[BFF Service<br/>Port: 3300]
    end

    subgraph "Microservices Layer"
        Invoice[Invoice Service<br/>Port: 3001]
        Product[Product Service<br/>Port: 3002]
        UserAccess[User Access Service<br/>Port: 3003]
        Authorizer[Authorizer Service<br/>Port: 3004]
        PDF[PDF Generator Service<br/>Port: 3005]
        Media[Media Service<br/>Port: 3006]
        Mail[Mail Service<br/>Port: 3007]
    end

    subgraph "Data Layer"
        Postgres[(PostgreSQL)]
        MongoDB[(MongoDB)]
        Redis[(Redis Cache)]
    end

    subgraph "Message Broker"
        Kafka[Apache Kafka]
    end

    subgraph "Observability Stack"
        Grafana[Grafana]
        Prometheus[Prometheus]
        Loki[Loki]
        Tempo[Tempo]
        Promtail[Promtail]
    end

    subgraph "Authentication"
        Keycloak[Keycloak]
    end

    Client --> BFF
    BFF --> Invoice
    BFF --> Product
    BFF --> UserAccess
    BFF --> Authorizer

    Invoice --> PDF
    Invoice --> Media
    Invoice --> Kafka
    Kafka --> Mail

    Product --> Postgres
    Invoice --> MongoDB
    UserAccess --> MongoDB

    BFF --> Redis
    Authorizer --> Redis

    BFF --> Prometheus
    Invoice --> Prometheus
    Product --> Prometheus
    UserAccess --> Prometheus

    BFF --> Tempo
    Invoice --> Tempo

    BFF --> Loki
    Invoice --> Loki

    Promtail -.-> Loki
    Prometheus --> Grafana
    Loki --> Grafana
    Tempo --> Grafana

    UserAccess --> Keycloak
    Authorizer --> Keycloak

    style BFF fill:#e1f5ff
    style Invoice fill:#fff3e0
    style Product fill:#fff3e0
    style UserAccess fill:#fff3e0
    style Authorizer fill:#fff3e0
    style PDF fill:#f3e5f5
    style Media fill:#f3e5f5
    style Mail fill:#f3e5f5
    style Kafka fill:#fce4ec
    style Grafana fill:#e8f5e9
```

### 🎯 Các Microservices Chính

#### 1️⃣ **BFF (Backend For Frontend)**

- **Vai trò**: API Gateway, điểm truy cập REST duy nhất cho client và webhook bên ngoài
- **Port**: `3300`
- **Chức năng**:
  - Cung cấp REST API & tài liệu Swagger (`/api/v1/docs`)
  - Xác thực & phân quyền qua Guards kết nối Authorizer Service
  - Rate limiting với Redis, xử lý Stripe Webhooks & Health Check

#### 2️⃣ **Invoice Service**

- **Vai trò**: Quản lý nghiệp vụ hóa đơn điện tử & thanh toán
- **Port**: `3001` (HTTP), `3201` (TCP)
- **Chức năng**:
  - CRUD và quản lý trạng thái hóa đơn trên MongoDB
  - Phối hợp tạo PDF, upload file và tích hợp cổng thanh toán Stripe
  - Phát sự kiện bất đồng bộ qua Apache Kafka khi gửi hóa đơn

#### 3️⃣ **Product Service**

- **Vai trò**: Quản lý danh mục sản phẩm/dịch vụ
- **Port**: `3002` (HTTP), `3202` (TCP)
- **Chức năng**:
  - Lưu trữ dữ liệu quan hệ trên PostgreSQL với TypeORM
  - Bao gồm Unit Tests và Integration Tests với Testcontainers

#### 4️⃣ **User Access Service**

- **Vai trò**: Quản lý thông tin người dùng và vai trò (RBAC)
- **Port**: `3003` (HTTP), `3203` (TCP), `5101` (gRPC)
- **Chức năng**:
  - Giao tiếp nội bộ tốc độ cao qua cả TCP và gRPC
  - Lưu trữ hồ sơ người dùng và phân quyền trên MongoDB

#### 5️⃣ **Authorizer Service**

- **Vai trò**: Xác thực và kiểm tra quyền truy cập tập trung
- **Port**: `3004` (HTTP), `3204` (TCP), `5100` (gRPC)
- **Chức năng**:
  - Xác thực JWT qua JWKS từ Keycloak
  - Tích hợp Keycloak Admin/Token API và bộ nhớ đệm Redis

#### 6️⃣ **PDF Generator Service**

- **Vai trò**: Kết xuất hóa đơn định dạng PDF
- **Port**: `3005` (HTTP), `3205` (TCP)
- **Chức năng**:
  - Render HTML từ EJS template và xuất PDF bằng Puppeteer

#### 7️⃣ **Media Service**

- **Vai trò**: Lưu trữ và quản lý tệp tin/chứng từ
- **Port**: `3006` (HTTP), `3206` (TCP)
- **Chức năng**:
  - Upload và quản lý tài nguyên trên Cloudinary

#### 8️⃣ **Mail Service**

- **Vai trò**: Gửi email thông báo hóa đơn và liên kết thanh toán
- **Port**: `3007` (HTTP)
- **Chức năng**:
  - Tiêu thụ sự kiện từ Kafka, render giao diện email bằng EJS và gửi qua SMTP (Nodemailer)

---

## 🛠️ Tech Stack

### Frontend & Giao Tiếp

- **Frontend**: Next.js 15 (App Router), React 19, TypeScript 5.8 (`apps/web`, port `4200`, proxy `/api/v1` sang BFF)

### Backend & Giao Tiếp

- **Framework**: NestJS 11, TypeScript 5.8, Express 5, RxJS
- **Giao thức nội bộ**: TCP, gRPC (`@grpc/grpc-js`, Protobuf), Apache Kafka (`kafkajs`)
- **Monorepo**: Nx Workspace 21.4, pnpm, Webpack

### Cơ Sở Dữ Liệu & Bảo Mật

- **Databases**: PostgreSQL (TypeORM), MongoDB (Mongoose), Redis (`cache-manager`, `@keyv/redis`)
- **Identity & Auth**: Keycloak 25.0, JWT (`jsonwebtoken`, `jwks-rsa`), RBAC Guards

### Dịch Vụ Tích Hợp

- **Thanh toán**: Stripe Checkout & Webhooks
- **Lưu trữ & Xuất bản**: Cloudinary, Puppeteer, EJS, Nodemailer

### Observability & Kiểm Thử

- **Logging**: Pino (`nestjs-pino`, `pino-loki`), Promtail, Grafana Loki
- **Metrics**: Prometheus (`@willsoto/nestjs-prometheus`, `prom-client`), Grafana
- **Tracing**: OpenTelemetry (`@opentelemetry/sdk-node`), Grafana Tempo
- **Testing**: Jest 30, `@nestjs/testing`, `@testcontainers/postgresql`, E2E Test Suite

---

## 📂 Cấu Trúc Dự Án

```text
einvoice-backend/
│
├── apps/                          # Các ứng dụng microservices & E2E
│   ├── bff/                       # API Gateway (REST + Swagger + Webhooks)
│   ├── invoice/                   # Invoice & Stripe Payment Service (TCP)
│   ├── product/                   # Product Service (TCP + PostgreSQL)
│   ├── user-access/               # User & Role Service (TCP + gRPC + MongoDB)
│   ├── authorizer/                # Auth Service (TCP + gRPC + Keycloak)
│   ├── pdf-generator/             # PDF Generation Service (TCP + Puppeteer)
│   ├── media/                     # Media Upload Service (TCP + Cloudinary)
│   ├── mail/                      # Email Notification Service (Kafka + SMTP)
│   ├── web/                       # Next.js 15 Web Portal (App Router, Port 4200)
│   └── einvoice-e2e/              # End-to-End Test Suite
│
├── libs/                          # Thư viện dùng chung trong Monorepo
│   ├── configuration/             # Quản lý và validate biến môi trường
│   ├── constants/                 # Hằng số & Enums dùng chung
│   ├── decorators/                # Custom NestJS Decorators
│   ├── entities/                  # TypeORM Entities (PostgreSQL)
│   ├── guards/                    # Authentication & Permission Guards
│   ├── interceptors/              # Exception, TCP Logging & Tracing Interceptors
│   ├── interfaces/                # Gateway DTOs, TCP/Queue Contracts & gRPC Protos
│   ├── kafka/                     # Kafka Dynamic Module & Client Service
│   ├── middlewares/               # HTTP Logger Middleware
│   ├── observability/             # Logging (Pino/Loki), Metrics (Prometheus), Tracing (OTel)
│   ├── schemas/                   # Mongoose Schemas (MongoDB)
│   └── utils/                     # Hàm tiện ích dùng chung
│
├── docker/                        # Cấu hình hạ tầng giám sát
│   ├── prometheus.yml             # Cấu hình Prometheus
│   ├── promtail-config.yaml       # Cấu hình Promtail
│   └── tempo.yaml                 # Cấu hình Grafana Tempo
│
├── tools/
│   └── seed.js                    # Script khởi tạo dữ liệu mẫu cho MongoDB
│
├── .env.example                   # Mẫu cấu hình biến môi trường
├── docker-compose.provider.yaml   # Docker Compose cho toàn bộ dịch vụ hạ tầng
├── nx.json                        # Cấu hình Nx Monorepo
├── package.json                   # Khai báo dependencies & scripts
└── tsconfig.base.json             # Cấu hình TypeScript & Path Aliases
```

---

## 🚀 Hướng Dẫn Cài Đặt & Chạy Dự Án

### 1️⃣ Cài đặt dependencies

```bash
pnpm install
```

### 2️⃣ Cấu hình biến môi trường

Sao chép file `.env.example` sang `.env` và điền các thông số kết nối (Keycloak, Cloudinary, Stripe, SMTP):

```bash
cp .env.example .env
```

Đặt `MAIL_HTTP_PORT` cho cổng HTTP của Mail Service (mặc định `3007`) và `MAIL_PORT` cho SMTP (ví dụ `587`). Khi chạy web cục bộ, đặt `PUBLIC_INVOICE_BASE_URL` thành `http://localhost:4200/lookup` và dùng hai đường dẫn `/payment/success`, `/payment/cancel` trên cùng cổng cho Stripe.

### 3️⃣ Khởi động hạ tầng Docker

```bash
pnpm docker:start:provider
```

Lệnh trên sẽ khởi chạy các container hạ tầng:

- **MongoDB** (`27017`), **PostgreSQL** (`5432`, **pgAdmin** `5050`), **Redis** (`6379`, **Redis Insight** `5540`)
- **Apache Kafka** (`9092`, `29092`)
- **Keycloak** (`8180`)
- **Grafana** (`3000`), **Prometheus** (`9090`), **Loki** (`3100`), **Tempo** (`3200`, `4317`, `4318`)

Nếu máy đã chạy MongoDB, PostgreSQL hoặc Redis trên các cổng mặc định, chỉ khởi động những dịch vụ còn thiếu. Ví dụ khi đã cấu hình ba cơ sở dữ liệu cục bộ trong `.env`, chạy `docker compose -f docker-compose.provider.yaml up -d keycloak kafka`.

Với Keycloak mới, tạo realm và client theo các biến `KEYCLOAK_*`. Bật Client authentication, Direct access grants và Service accounts roles. Cấp quyền `realm-management/manage-users` cho service account để tạo tài khoản. Đồng bộ client secret vào `.env`.

Với MongoDB mới, cần khởi tạo hai vai trò mặc định để tài khoản có quyền truy cập. Dùng Node.js hỗ trợ `--env-file` để script đọc đúng cấu hình MongoDB.

```bash
node --env-file=.env tools/seed.js apps/user-access/src/seeder migrate
```

### 4️⃣ Khởi chạy các Microservices

Chạy toàn bộ các service:

```bash
pnpm dev
```

Hoặc chạy riêng 8 dịch vụ backend, bao gồm Product để đối chiếu giá và VAT khi lập hóa đơn:

```bash
pnpm dev-lite
```

Hoặc chỉ chạy riêng giao diện Web (Next.js):

```bash
pnpm dev:web
```

---

## 📊 Cổng Dịch Vụ & Giám Sát

| Dịch vụ                | Địa chỉ                                              | Thông tin đăng nhập mặc định |
| :--------------------- | :--------------------------------------------------- | :--------------------------- |
| **Web Portal**         | `http://localhost:4200`                              | Đăng nhập / Đăng ký dùng thử |
| **Tra cứu công khai**  | `http://localhost:4200/lookup/:lookupToken`          | Không cần đăng nhập          |
| **Kết quả thanh toán** | `http://localhost:4200/payment/success` \| `/cancel` | Trang đích sau Stripe        |
| **BFF REST API**       | `http://localhost:3300/api/v1`                       | Bearer JWT                   |
| **Swagger UI**         | `http://localhost:3300/api/v1/docs`                  | -                            |
| **Grafana**            | `http://localhost:3000`                              | `admin` / `admin`            |
| **Prometheus**         | `http://localhost:9090`                              | -                            |
| **Keycloak**           | `http://localhost:8180`                              | `admin` / `admin`            |
| **pgAdmin**            | `http://localhost:5050`                              | `admin@admin.com` / `admin`  |
| **Redis Insight**      | `http://localhost:5540`                              | -                            |

---

## 🔗 Các Nhóm Endpoint Chính (BFF — Port `3300`)

```text
GET    /api/v1/docs                # Tài liệu OpenAPI / Swagger
GET    /api/v1/health/liveness     # Kiểm tra liveness
GET    /api/v1/health/readiness    # Kiểm tra readiness các dịch vụ
GET    /api/v1/health/startup      # Kiểm tra startup
POST   /api/v1/authorizer/register # Tự đăng ký tài khoản (role mặc định accountant)
POST   /api/v1/authorizer/login    # Đăng nhập lấy access/refresh token
POST   /api/v1/authorizer/refresh  # Làm mới access token từ refresh token
GET    /api/v1/user/me             # Xem hồ sơ và danh sách quyền của tôi
GET    /api/v1/user                # Danh sách người dùng (Admin)
GET    /api/v1/user/:id            # Chi tiết người dùng (Admin)
POST   /api/v1/user                # Tạo người dùng mới (Admin)
GET    /api/v1/product             # Danh sách sản phẩm
GET    /api/v1/product/:id         # Chi tiết sản phẩm
POST   /api/v1/product             # Tạo sản phẩm mới
PATCH  /api/v1/product/:id         # Cập nhật sản phẩm
DELETE /api/v1/product/:id         # Xóa sản phẩm
GET    /api/v1/invoice                    # Danh sách hóa đơn (phân trang, lọc trạng thái/tìm kiếm/ngày)
GET    /api/v1/invoice/summary            # Thống kê tổng quan Dashboard (doanh thu, công nợ, quá hạn, sai sót, đánh giá)
GET    /api/v1/invoice/feedbacks          # Danh sách đánh giá khách hàng & điểm trung bình (Admin/Accountant)
GET    /api/v1/invoice/:id                # Chi tiết hóa đơn & link PDF/biên lai
POST   /api/v1/invoice                    # Tạo hóa đơn (tự đối chiếu giá/VAT từ Product Service & sinh mã INV-YYYYMM-xxxx)
PATCH  /api/v1/invoice/:id                # Cập nhật hóa đơn nháp (created)
PATCH  /api/v1/invoice/:id/dispute/resolve # Xử lý yêu cầu báo sai sót hóa đơn (resolved / rejected)
DELETE /api/v1/invoice/:id                # Xóa hóa đơn nháp (created)
POST   /api/v1/invoice/:id/cancel         # Hủy hóa đơn chưa thanh toán
POST   /api/v1/invoice/:id/send           # Xuất PDF kèm mã QR, upload Cloudinary, tạo link Stripe & gửi email
GET    /api/v1/public/invoice/:lookupToken          # Cổng tra cứu hóa đơn công khai (không cần đăng nhập)
POST   /api/v1/public/invoice/:lookupToken/pay      # Tạo/làm mới liên kết thanh toán Stripe công khai
POST   /api/v1/public/invoice/:lookupToken/dispute  # Khách hàng báo sai sót hóa đơn (gửi thông báo qua Kafka/Mail)
POST   /api/v1/public/invoice/:lookupToken/feedback # Khách hàng đánh giá 1–5 sao & góp ý
POST   /api/v1/webhook/stripe             # Nhận sự kiện thanh toán Stripe (cập nhật PAID, xuất biên lai & gửi email)
```

---

## 🧪 Kiểm Thử & Chất Lượng Mã Nguồn

```bash
# Chạy unit / integration test cho một service
pnpm nx test product

# Chạy kiểm thử E2E với dữ liệu và tài khoản tích hợp dành riêng cho test.
# Lệnh này khởi động cả backend và web, tạo tài khoản, phát hành hóa đơn và kích hoạt gửi mail.
pnpm nx e2e einvoice-e2e

# Kiểm tra lint cho toàn bộ workspace
pnpm nx run-many -t lint
```

---

## 📜 Giấy Phép

Dự án được phát hành theo giấy phép **MIT License**.
