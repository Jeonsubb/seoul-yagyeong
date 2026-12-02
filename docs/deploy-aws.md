# AWS 배포 가이드 (컨테이너 기반)

서울야경은 이미지 하나(`Dockerfile`)를 `ROLE` 환경변수로 나눠 앱과 수집기로 실행한다. 이 문서는 해커톤 시연용의 가장 간단한 구성(A)과, 계속 운영할 때의 구성(B)을 설명한다.

> 이 가이드의 명령은 실제 AWS 계정에서 실행해 검증하지 않았다. 로컬의 `docker compose up`으로 확인한 구성을 AWS 서비스에 옮기는 절차를 적은 것이다. 리전은 서울(`ap-northeast-2`)을 기준으로 한다.

## 공통: 컨테이너가 하는 일

| ROLE | 시작할 때 하는 일 | 포트 |
| --- | --- | --- |
| `app` (기본) | `prisma migrate deploy` → DB가 비어 있으면 샘플 스냅샷 적재 → `SEED_ON_START=true`이고 사용자 테이블이 비어 있으면 예시 데이터 시드 → `next start` | 3000 |
| `collector` | 수집 루프(슬롯 상태 자동 전이 1분, 실시간 30분, 분기 확인 1일) | 없음 |

- 상태 확인 경로: `GET /api/health` (DB 연결까지 확인, 실패 시 503)
- 수집기는 **1개만** 실행한다. 여러 개를 띄우면 호출 간격 제한과 하루 상한이 프로세스마다 따로 적용되어 호출 수가 배로 늘어난다.
- 앱은 사진을 `UPLOAD_DIR`에 파일로 저장한다. 컨테이너가 바뀌어도 남도록 영구 저장소를 붙여야 한다.

### 환경변수

| 이름 | 운영 값 | 비고 |
| --- | --- | --- |
| `DATABASE_URL` | `postgresql://USER:PASS@HOST:5432/bamjari?schema=public` | 비밀 값 |
| `SEOUL_OPENAPI_KEY` | 열린데이터광장 인증키 | 비밀 값. 비우면 샘플 스냅샷 모드 |
| `SESSION_SECRET` | 32자 이상 임의 문자열 (`openssl rand -base64 48`) | 비밀 값. 바꾸면 모든 세션이 무효가 된다 |
| `APP_URL` | `https://도메인` | `https://`로 시작해야 세션 쿠키에 `Secure`가 붙는다 |
| `UPLOAD_DIR` | `/data/uploads` | 영구 저장소 경로 |
| `SEED_ON_START` | 시연은 `true`, 실제 운영은 `false` | 예시 계정은 비밀번호가 공개돼 있다 |
| `DEMO_ROLLING_SCHEDULE` | 시연은 `true`, 실제 운영은 `false` | 예시 일정을 매일 7일 앞까지 채운다 |
| `FEATURE_PRIVATE_SPACES`, `FEATURE_FOOD_CONTENT` | `false` | 2단계·음식 유형 |
| `REALTIME_INTERVAL_MIN` 등 | 기본값 | `.env.example` 참고 |

## A. 가장 간단한 구성: EC2 한 대 + docker compose

해커톤 시연에 권장한다. 로컬에서 검증한 `docker-compose.yml`을 그대로 쓴다.

```
인터넷 ── (443) Caddy ── (3000) app ── db(PostgreSQL 컨테이너)
                               collector ┘
```

1. **EC2 생성**: Amazon Linux 2023, `t3.small` 이상(빌드에 메모리 2GB 필요), 디스크 20GB. 보안 그룹은 80·443을 전체에, 22를 내 IP에만 연다. 탄력적 IP를 붙이고 도메인의 A 레코드를 연결한다.
2. **Docker 설치**
   ```bash
   sudo dnf install -y docker git
   sudo systemctl enable --now docker
   sudo usermod -aG docker ec2-user   # 다시 로그인
   sudo mkdir -p /usr/local/lib/docker/cli-plugins
   sudo curl -sSL https://github.com/docker/compose/releases/latest/download/docker-compose-linux-x86_64 \
     -o /usr/local/lib/docker/cli-plugins/docker-compose
   sudo chmod +x /usr/local/lib/docker/cli-plugins/docker-compose
   ```
3. **코드와 환경변수**
   ```bash
   git clone <저장소 주소> bamjari && cd bamjari
   cp .env.example .env
   # .env 수정: SEOUL_OPENAPI_KEY, SESSION_SECRET, POSTGRES_PASSWORD, APP_URL=https://도메인
   chmod 600 .env
   ```
   `docker-compose.yml`의 DB 포트 공개(`ports: "5440:5432"`)는 운영 서버에서는 지운다.
4. **HTTPS**: 앱 앞에 Caddy를 두면 인증서를 자동으로 받는다. `docker-compose.override.yml`을 만들어 추가한다.
   ```yaml
   services:
     app:
       ports: !reset []        # 3000을 밖으로 열지 않는다
     caddy:
       image: caddy:2
       restart: unless-stopped
       ports: ["80:80", "443:443"]
       command: caddy reverse-proxy --from 도메인 --to app:3000
       volumes: [caddy_data:/data]
       depends_on: [app]
   volumes:
     caddy_data:
   ```
5. **실행**: `docker compose up -d --build` 후 `docker compose ps`로 app이 healthy인지, `docker compose logs -f collector`로 수집이 도는지 본다.
6. **백업**: `docker compose exec db pg_dump -U bamjari bamjari | gzip > backup.sql.gz`를 cron으로 돌려 S3에 올린다. 업로드 사진은 `uploads` 볼륨에 있다.

HTTPS는 꼭 붙인다. 휴대폰 브라우저의 "내 위치"와 홈 화면 설치(PWA)는 보안 연결에서만 동작한다.

## B. 운영 구성: ECS Fargate + RDS + ALB

```
Route 53 ─ ACM 인증서 ─ ALB(443) ─ ECS 서비스 app (태스크 1~N) ─┬─ RDS PostgreSQL
                                   ECS 서비스 collector (태스크 1) ┘
                                   EFS(/data/uploads) ← app
                                   Secrets Manager → 태스크 환경변수
```

### 1. 이미지를 ECR에 올린다

```bash
AWS_REGION=ap-northeast-2
ACCOUNT=$(aws sts get-caller-identity --query Account --output text)
REPO=$ACCOUNT.dkr.ecr.$AWS_REGION.amazonaws.com/bamjari

aws ecr create-repository --repository-name bamjari --region $AWS_REGION
aws ecr get-login-password --region $AWS_REGION | docker login --username AWS --password-stdin ${REPO%/*}
docker build --platform linux/amd64 -t $REPO:latest .
docker push $REPO:latest
```

Apple Silicon에서 빌드할 때는 `--platform linux/amd64`를 꼭 붙인다(Fargate 기본 아키텍처). ARM으로 실행하려면 태스크 정의의 `runtimePlatform`을 `ARM64`로 맞춘다.

### 2. 네트워크

- VPC에 퍼블릭 서브넷 2개(ALB), 프라이빗 서브넷 2개(ECS, RDS, EFS)를 둔다.
- 프라이빗 서브넷에서 열린데이터광장으로 나가야 하므로 NAT 게이트웨이가 필요하다. 수집 대상 주소가 `http://openapi.seoul.go.kr:8088`이라 **아웃바운드 8088 포트**를 허용해야 한다(기본 보안 그룹은 아웃바운드 전체 허용).
- 보안 그룹: ALB(443 ← 전체), app(3000 ← ALB), RDS(5432 ← app·collector), EFS(2049 ← app).

### 3. RDS PostgreSQL

- PostgreSQL 16, `db.t4g.micro`부터 시작한다. 프라이빗 서브넷, 퍼블릭 액세스 없음, 자동 백업 7일.
- 데이터 크기: 분기 데이터 약 10만 행(최신 분기만 보관), 실시간 스냅샷은 하루 약 5,800행씩 늘어난다. 1년에 약 210만 행이다.
- DB 이름 `bamjari`를 만들고 접속 주소로 `DATABASE_URL`을 구성한다.

### 4. 비밀 값

Secrets Manager에 `bamjari/DATABASE_URL`, `bamjari/SEOUL_OPENAPI_KEY`, `bamjari/SESSION_SECRET`을 만든다. 태스크 실행 역할에 `secretsmanager:GetSecretValue` 권한을 준다. 인증키를 이미지나 태스크 정의의 평문 환경변수에 넣지 않는다.

### 5. EFS (업로드 사진)

EFS 파일 시스템과 액세스 포인트(경로 `/uploads`, POSIX 사용자 1000:1000 — 이미지의 `node` 사용자)를 만들고 app 태스크의 `/data/uploads`에 붙인다. S3로 바꾸려면 `src/lib/upload.ts`의 `saveImage`·`readImage`·`deleteImage` 세 함수만 교체하면 된다.

### 6. 태스크 정의

app과 collector는 같은 이미지에 `ROLE`만 다르다. app 예시는 다음과 같다.

```json
{
  "family": "bamjari-app",
  "networkMode": "awsvpc",
  "requiresCompatibilities": ["FARGATE"],
  "cpu": "512",
  "memory": "1024",
  "executionRoleArn": "arn:aws:iam::<계정>:role/bamjariTaskExecutionRole",
  "containerDefinitions": [
    {
      "name": "app",
      "image": "<계정>.dkr.ecr.ap-northeast-2.amazonaws.com/bamjari:latest",
      "portMappings": [{ "containerPort": 3000 }],
      "environment": [
        { "name": "ROLE", "value": "app" },
        { "name": "APP_URL", "value": "https://도메인" },
        { "name": "UPLOAD_DIR", "value": "/data/uploads" },
        { "name": "SEED_ON_START", "value": "false" },
        { "name": "TZ", "value": "Asia/Seoul" }
      ],
      "secrets": [
        { "name": "DATABASE_URL", "valueFrom": "arn:aws:secretsmanager:ap-northeast-2:<계정>:secret:bamjari/DATABASE_URL" },
        { "name": "SEOUL_OPENAPI_KEY", "valueFrom": "arn:aws:secretsmanager:ap-northeast-2:<계정>:secret:bamjari/SEOUL_OPENAPI_KEY" },
        { "name": "SESSION_SECRET", "valueFrom": "arn:aws:secretsmanager:ap-northeast-2:<계정>:secret:bamjari/SESSION_SECRET" }
      ],
      "mountPoints": [{ "sourceVolume": "uploads", "containerPath": "/data/uploads" }],
      "healthCheck": {
        "command": ["CMD-SHELL", "node -e \"fetch('http://127.0.0.1:3000/api/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))\""],
        "interval": 15, "timeout": 5, "retries": 5, "startPeriod": 60
      },
      "logConfiguration": {
        "logDriver": "awslogs",
        "options": { "awslogs-group": "/ecs/bamjari", "awslogs-region": "ap-northeast-2", "awslogs-stream-prefix": "app" }
      }
    }
  ],
  "volumes": [
    { "name": "uploads", "efsVolumeConfiguration": { "fileSystemId": "fs-xxxx", "transitEncryption": "ENABLED", "authorizationConfig": { "accessPointId": "fsap-xxxx" } } }
  ]
}
```

collector는 `ROLE=collector`, CPU 256 / 메모리 512, 포트·볼륨·상태 확인 없이 같은 비밀 값을 쓴다. 시연 환경에서 예시 일정을 유지하려면 collector에 `DEMO_ROLLING_SCHEDULE=true`를 준다.

### 7. 서비스

| 서비스 | 태스크 수 | 설정 |
| --- | --- | --- |
| `bamjari-app` | 1 이상 | ALB 대상 그룹(HTTP 3000, 상태 확인 `/api/health`), 프라이빗 서브넷 |
| `bamjari-collector` | **정확히 1** | 로드 밸런서 없음. 배포 설정을 최소 0% / 최대 100%로 두어 새 태스크와 기존 태스크가 동시에 돌지 않게 한다. |

배포 순서는 app 먼저다(app이 시작할 때 마이그레이션을 적용한다). app을 2개 이상으로 늘릴 때는 아래 "여러 대로 늘릴 때"를 먼저 읽는다.

### 8. ALB와 도메인

- ACM에서 인증서를 발급받아 ALB의 443 리스너에 붙이고, 80은 443으로 리다이렉트한다.
- Route 53에서 도메인을 ALB에 별칭으로 연결한다.
- ALB가 `X-Forwarded-For`를 넣어 주므로 요청 제한이 실제 클라이언트 IP 기준으로 동작한다.

### 9. 배포 후 확인

1. `https://도메인/api/health`가 `{"ok":true}`를 돌려주는지 본다.
2. CloudWatch Logs `/ecs/bamjari`의 collector 스트림에서 "실시간 수집: 성공 121"을 확인한다.
3. 플랫폼 관리자 계정으로 `/admin`의 "데이터 수집 상태"를 본다.
4. 휴대폰에서 접속해 "내 위치"와 홈 화면 설치가 되는지 본다.

## 여러 대로 늘릴 때

현재 구현에는 인스턴스 1대를 전제로 한 부분이 있다.

| 항목 | 현재 | 여러 대일 때 |
| --- | --- | --- |
| 요청 제한 | 프로세스 메모리에 카운터 저장 | 인스턴스마다 따로 세므로 한도가 인스턴스 수만큼 느슨해진다. Redis(ElastiCache) 등 공유 저장소로 옮긴다. |
| 마이그레이션 | app이 시작할 때마다 실행 | Prisma가 잠금을 잡으므로 동시에 떠도 안전하지만, 배포 파이프라인의 별도 단계로 빼는 편이 깔끔하다. |
| 업로드 | 로컬 디렉터리 | EFS(위 5번) 또는 S3 |
| 세션 | DB 저장 | 그대로 쓸 수 있다 |
| 수집기 | 1개 전제 | 1개를 유지한다 |

## 첫 관리자 계정

`SEED_ON_START=false`로 운영하면 예시 계정이 없다. 가입 화면에서는 관리자 역할을 고를 수 없으므로, 일반 계정으로 가입한 뒤 DB에서 한 번 승격한다.

```sql
UPDATE "User" SET role = 'ADMIN', status = 'ACTIVE' WHERE email = '관리자 이메일';
```

## 비용 감각 (서울 리전, 대략)

구성 A는 `t3.small` 한 대와 디스크로 월 3만 원 안팎이다. 구성 B는 Fargate 태스크 2개, RDS `db.t4g.micro`, ALB, NAT 게이트웨이를 합쳐 월 10만 원대이고, 이 중 NAT 게이트웨이와 ALB의 고정 비용이 절반가량이다. 정확한 금액은 AWS 요금 계산기로 확인한다.
