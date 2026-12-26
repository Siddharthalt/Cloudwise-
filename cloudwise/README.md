## 1. Project overview
CloudWise | Name: ____ | Roll no: ____ | Problem 2
Recommends cloud models, compares costs and simulates scaling for startups.

## 2. System parameters
70% utilisation, minimum 1 instance, 1 hour scale-up delay. Set in `lib/config.js` with the rate card.

## 3. Technical architecture
![diagram](docs/architecture.png)
| Layer | Runs on | Model | Why |
|---|---|---|---|
| Frontend | Vercel CDN | PaaS | Git push deploys, no servers to manage |
| Backend | Vercel serverless functions | PaaS (FaaS) | Scales automatically, stateless |
| Database | Neon Postgres | PaaS (DBaaS) | Managed, scales to zero |
| Object storage | Not used | - | Not needed |

## 4. Proof of zero cost
Vercel Hobby and Neon Free. No card was entered and no paid plan was started.

## 5. Scaling to 800 users
Static page is served from the CDN. API calls run in parallel serverless instances. The likely first limit is the database (compute, cold start after idle); the free function quota comes next. Calculation is stateless, so more instances can be added. This has not been load tested.

## 6. Setup and API
`npm install`, copy `.env.example` to `.env.local` (`DATABASE_URL`, `ROLL_NO`), then `npx vercel dev`.
- `POST /api/estimate` returns the cost breakdown
- `POST /api/scenarios` saves a workload, returns `{id}`
- `GET /api/scenarios?id=` returns workload and result
- `GET /health`

Body: `{"users":500,"storageGB":50,"dataOutGB":100,"traffic":[24 numbers],"osControl":false,"onCampus":false,"shared":false}`

## 7. Important links
Live demo: ____ | /health: ____ | GitHub: ____ | Video: ____

## 8. Declaration
This is my own work. AI tools used: Claude, for code and README drafting.
