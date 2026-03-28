# The Gym Dietitian

A Next.js 14 application for professional nutrition and diet planning for fitness enthusiasts.

## Project Structure

```
src/
├── app/
│   ├── (public)/           # Public marketing pages
│   │   ├── signin/
│   │   └── signup/
│   ├── (app)/              # Authenticated application
│   │   ├── layout.tsx
│   │   ├── (admin)/        # Admin routes
│   │   │   └── admin/
│   │   └── (client)/       # Client routes
│   │       └── dashboard/
│   ├── api/                # API routes
│   │   ├── health/
│   │   └── auth/
│   ├── layout.tsx          # Root layout
│   ├── page.tsx            # Homepage
│   └── globals.css         # Global styles
├── lib/
│   ├── modules/            # Domain-specific logic
│   │   ├── users.ts
│   │   └── index.ts
│   ├── auth.ts             # Authentication utilities
│   ├── constants.ts        # App constants and brand colors
│   ├── db.ts               # Database connection
│   ├── errors.ts           # Custom error classes
│   ├── logger.ts           # Logging setup
│   ├── utils.ts            # Utility functions
│   └── validation.ts       # Zod schemas
├── types/
│   └── index.ts            # Shared types
└── middleware.ts           # Auth middleware
prisma/
├── schema.prisma           # Database schema
└── seed.ts                 # Database seeding
```

## Tech Stack

- **Frontend**: Next.js 14, React 18, TailwindCSS 4, TypeScript
- **Backend**: Next.js API Routes, Prisma ORM
- **Database**: PostgreSQL
- **Authentication**: JWT + bcrypt
- **Validation**: Zod
- **Testing**: Jest, React Testing Library
- **Styling**: TailwindCSS with custom brand colors

## Brand Colors

- **Primary Gold**: #9C8B6E
- **Secondary Gold**: #8b7d63
- **Dark Text**: #3d3528
- **Light Background**: #F5F0E8

## Setup

### 1. Install Dependencies

```bash
npm install
```

### 2. Environment Variables

Copy `.env.example` to `.env.local` and fill in the required values:

```bash
cp .env.example .env.local
```

### 3. Database Setup

```bash
# Generate Prisma client
npm run db:generate

# Run migrations
npm run db:migrate

# Seed database (optional)
npm run db:seed
```

### 4. Development

```bash
npm run dev
```

The application will be available at `http://localhost:3000`.

## Available Scripts

- `npm run dev` - Start development server
- `npm run build` - Build for production
- `npm run start` - Start production server
- `npm run lint` - Run ESLint
- `npm run test` - Run Jest tests
- `npm run test:watch` - Run tests in watch mode
- `npm run test:coverage` - Generate coverage report
- `npm run type-check` - Check TypeScript types
- `npm run db:migrate` - Run Prisma migrations
- `npm run db:generate` - Generate Prisma client
- `npm run db:push` - Push schema to database
- `npm run db:studio` - Open Prisma Studio
- `npm run db:seed` - Seed database

## API Routes

- `GET /api/health` - Health check endpoint
- `POST /api/auth` - Authentication endpoint (placeholder)

## Features

### Authentication
- User registration and sign-in
- JWT-based sessions
- Password hashing with bcrypt
- Role-based access control (ADMIN, DIETITIAN, CLIENT)

### Database
- PostgreSQL with Prisma ORM
- Type-safe database queries
- Automated migrations
- Audit logging support

### Validation
- Input validation with Zod
- Email and password validation
- Pagination support

### Error Handling
- Custom error classes
- Proper HTTP status codes
- Error logging

### Development
- TypeScript with strict mode
- ESLint configuration
- Jest testing setup
- Hot module reloading

## Fonts

- **Headings**: Lora (serif)
- **Body**: Poppins (sans-serif)

Both fonts are loaded from Google Fonts with font swap strategy.

## Browser Support

- Chrome/Edge (latest)
- Firefox (latest)
- Safari (latest)

## License

ISC
