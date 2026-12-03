PennyWise 💰<img width="1901" height="920" alt="Screenshot 2026-12-03 141137" src="https://github.com/user-attachments/assets/013bf974-1cf2-4b45-8196-fe7f499ee788" />
<img width="1908" height="910" alt="Screenshot 2026-12-03 141123" src="https://github.com/user-attachments/assets/a86a494f-f853-4263-b8b2-b14b3906bafe" />
<img width="1910" height="917" alt="Screenshot 2026-12-03 141110" src="https://github.com/user-attachments/assets/62b2cc20-7ba5-442d-88a5-09c2c84b3fb5" />
<img width="1911" height="906" alt="Screenshot 2026-12-03 141059" src="https://github.com/user-attachments/assets/2f16ca44-23e6-4dbb-8a90-72014ff01794" />
<img width="1912" height="916" alt="Screenshot 2026-12-03 141045" src="https://github.com/user-attachments/assets/0f30ec10-aec4-456c-8094-03ed4c84e9ac" />
<img width="1912" height="915" alt="Screenshot 2026-12-03 140843" src="https://github.com/user-attachments/assets/6595ab1d-2d1b-42d4-ab69-c4ce389a2926" />
<img width="1907" height="917" alt="Screenshot 2026-12-03 140826" src="https://github.com/user-attachments/assets/c5720e12-32a5-40fd-9b79-0dda1ec41e76" />
<img width="1910" height="915" alt="Screenshot 2026-12-03 140808" src="https://github.com/user-attachments/assets/73735745-dad6-4390-ad85-051defe74b47" />
<img width="1910" height="922" alt="Screenshot 2026-12-03 140749" src="https://github.com/user-attachments/assets/462a52d9-7087-450e-9e66-bca254c58b10" />


Take control of your finances. Make every rand count.

PennyWise is a full-stack financial management application designed to simplify how individuals and households manage their money.

Whether you're tracking personal income and expenses, planning monthly budgets, working towards savings goals, or managing shared household finances, PennyWise provides a centralized platform to help you stay organized and make informed financial decisions.

Unlike traditional banking applications, PennyWise does not connect to bank accounts or require banking credentials. Instead, users manually record their financial activities, allowing the system to calculate estimated financial positions and provide insights based on the information entered.

The goal is simple: make financial management more accessible, transparent, and organized.

---

🌐 Live Application

Explore PennyWise:

"Launch PennyWise" (Coming Soon)

The application will be accessible through its Microsoft Azure deployment URL.

---

📸 Application Preview

Screenshots showcasing the PennyWise interface and its core functionality will be added here.

Dashboard

<!-- Add dashboard screenshot here -->Personal Financial Management

<!-- Add personal workspace screenshot here -->Shared Household Management

<!-- Add shared workspace screenshot here -->Financial Insights and Analytics

<!-- Add analytics screenshot here -->---

✨ Features

1. Personal Financial Management

A dedicated workspace for managing individual finances.

- Income Tracking: Record multiple income sources, including salaries, freelance earnings, and other income. Supports recurring and one-time income.
- Expense Tracking: Record everyday expenses and manage recurring monthly bills.
- Budget Management: Set spending limits for individual categories and monitor spending through visual progress indicators.
- Savings Goals: Create multiple savings targets, contribute funds over time, and monitor progress.
- Financial Dashboard: View estimated available funds, income received, monthly expenses, and other important financial information in one place.

2. Shared Household Management

A collaborative financial workspace designed for partners, families, and roommates who share financial responsibilities.

- Create and Join Households: Create a shared financial space and invite other members to participate.
- Member Invitations: Invite members through email-based invitation codes.
- Shared Contributions: Record individual contributions towards a common household fund.
- Shared Expense Tracking: Record expenses paid from shared funds while maintaining a transaction history that identifies the member who entered each transaction.
- Shared Budgets: Establish category-based spending limits for the household.
- Shared Savings Goals: Work towards common financial targets and track collective progress.
- Workspace Switching: Seamlessly switch between personal and shared financial workspaces without logging out.

3. Financial Insights and Analytics

Transform financial records into meaningful information.

- Automated Financial Insights: Generate plain-language observations about spending habits, income, and financial patterns.
- Spending Breakdown: Interactive pie charts showing how expenses are distributed across different categories.
- Spending Trends: Six-month line charts for reviewing historical spending patterns.
- Budget Monitoring: Visual indicators highlight categories approaching or exceeding their allocated spending limits.

4. Authentication and Security

PennyWise incorporates authentication and access-control mechanisms to protect user information.

- JWT-based authentication for user sessions.
- Password hashing using bcrypt.
- Protected frontend routes and backend API endpoints.
- User-specific data access and household membership authorization.
- Environment variables for sensitive configuration.
- Email-based household invitations through Brevo SMTP.

---

🛠️ Technology Stack

PennyWise is built using a modern JavaScript-based full-stack architecture.

Component| Technologies
Frontend| React, Vite, JavaScript
Routing| React Router DOM
Data Visualization| Recharts
UI Icons| Lucide React
Backend| Node.js, Express.js
Database| Microsoft SQL Server, Azure SQL Database
Authentication| JSON Web Tokens (JWT), bcrypt
Email Integration| Nodemailer, Brevo SMTP
API Architecture| RESTful APIs
Deployment| Microsoft Azure App Service (planned)

---

🏗️ Application Architecture

PennyWise follows a client-server architecture that separates the presentation layer, application logic, and data storage.

Frontend — React and Vite

Provides the user interface through which users manage personal finances, interact with shared workspaces, and visualize financial information.

Backend — Node.js and Express.js

Handles authentication, authorization, financial calculations, business logic, API requests, and communication with the database.

Database — Azure SQL Database

Provides relational data storage for user accounts, financial transactions, income records, expenses, budgets, savings goals, and shared household information.

Communication — REST API

The frontend communicates with the backend through HTTP requests to RESTful API endpoints.

---

📂 Project Structure

PennyWise/
│
├── src/
│   └── PennyWise.Api-Node/
│       ├── middleware/       # Authentication middleware
│       ├── routes/           # API endpoints
│       ├── utils/            # Email utilities
│       ├── db.js             # Database connection
│       └── server.js         # Express server entry point
│
└── PennyWise.Web/
    ├── src/
    │   ├── api/              # API client and request handling
    │   ├── components/       # Reusable UI components
    │   ├── pages/            # Application pages
    │   ├── App.jsx           # Application routing
    │   └── index.css         # Global styles
    │
    └── vite.config.js        # Vite configuration

---

🔐 Financial Data and Privacy

PennyWise is designed as a financial management tool, not a banking platform.

- No bank account credentials are required.
- Users manually maintain their income and expense records.
- Financial calculations are based on user-provided information.
- Personal and shared financial information is separated through access-control mechanisms.
- Shared transactions maintain records of the members responsible for entering them.

Important: Financial figures displayed in PennyWise represent estimates based on information entered by users. They should not be interpreted as verified bank balances or real-time banking information.

---

🚀 Getting Started

To run PennyWise locally, you will need:

- Node.js and npm
- Microsoft SQL Server or an accessible Azure SQL Database
- Git

1. Clone the repository

git clone YOUR_GITHUB_REPOSITORY_URL
cd PennyWise

2. Set up the backend

cd src/PennyWise.Api-Node
npm install

Configure the backend environment variables in a ".env" file.

Example configuration:

DB_SERVER=your_database_server
DB_NAME=your_database_name
DB_USER=your_database_user
DB_PASSWORD=your_database_password
JWT_SECRET=your_jwt_secret

Configure the remaining email and application-specific environment variables according to the backend implementation.

Start the backend:

node server.js

3. Set up the frontend

Open another terminal:

cd PennyWise/PennyWise.Web
npm install
npm run dev

Open the local development URL provided by Vite in your browser.

Note: Database configuration, environment variables, and any additional setup requirements must be completed before running the application.

---

🎯 Project Objectives

PennyWise was developed to explore how software engineering can address everyday financial management challenges.

The project brings together several software development concepts, including:

- Full-stack web application development.
- RESTful API design and integration.
- Relational database design and management.
- Authentication and authorization.
- Shared data management and access control.
- Financial calculations and data visualization.
- Email integration and transactional workflows.
- Cloud database integration.

Beyond individual financial tracking, PennyWise explores how collaborative financial management can be implemented through shared workspaces, contribution records, and transparent expense tracking.

---

🔮 Future Improvements

Planned areas for further development include:

- Cloud deployment and production configuration.
- Automated testing and expanded test coverage.
- Further improvements to financial analytics.
- Additional application security enhancements.
- Performance and user experience improvements.

---

👩‍💻 Author

Developed as a full-stack software development project, demonstrating the application of programming, database management, API development, authentication, and software engineering principles to a practical financial management problem.
Lusunzi Rinae...
---

📄 License

This project is currently available for viewing and demonstration purposes. Licensing and usage terms will be specified separately.

---

PennyWise — Manage your money. Understand your spending. Plan your future.
