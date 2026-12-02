
# AI Chatbot

**Nishita's AI Chatbot** is an AI-powered chatbot application that provides intelligent responses based on different chat categories. It uses Google Gemini API for AI-generated responses and supports real-time communication.

## Live Demo

- **Live Website:** https://ai-chatbot-frontend-zbcl.onrender.com
- **GitHub Repository:** https://github.com/nishitatrivedi/AI-Chatbot

## Features

- User Signup and Login
- AI-powered chat using Google Gemini API
- Multiple chat categories
- Real-time communication using Socket.IO
- Chat history stored in MongoDB
- Response rating and feedback
- Light and Dark Mode
- User authentication using JWT
- Password encryption
- Rate limiting for security
- Responsive design for mobile and desktop

## Technologies Used

### Frontend
- Next.js
- React
- TypeScript
- Tailwind CSS

### Backend
- Node.js
- Express.js
- Socket.IO

### Database
- MongoDB Atlas
- Mongoose

### AI Integration
- Google Gemini API

## Project Structure

```text
AI-Chatbot/
├── frontend/
│   └── app/
├── backend/
│   └── index.js
└── README.md
```

## Installation and Setup

### 1. Clone the Repository

```bash
git clone https://github.com/nishitatrivedi/AI-Chatbot.git
cd AI-Chatbot
```

### 2. Setup Backend

```bash
cd backend
npm install
```

Create a `.env` file inside the backend folder and add:

```env
GEMINI_API_KEY=your_gemini_api_key
MONGODB_URI=your_mongodb_connection_string
JWT_SECRET=your_jwt_secret
```

Start the backend server:

```bash
node index.js
```

### 3. Setup Frontend

Open a new terminal:

```bash
cd frontend
npm install
npm run dev
```

Open the application at:

```text
http://localhost:3000
```

## Environment Variables

The application requires the following environment variables:

| Variable | Description |
|---|---|
| GEMINI_API_KEY | Google Gemini API key |
| MONGODB_URI | MongoDB connection string |
| JWT_SECRET | Secret key used for JWT authentication |

**Important:** Never upload your `.env` file or secret API keys to GitHub.

## Deployment

The application is deployed using Render.

- Frontend: Render Static Site
- Backend: Render Web Service
- Database: MongoDB Atlas
- AI Model: Google Gemini API

## Author

**Nishita Trivedi**

GitHub: https://github.com/nishitatrivedi

LinkedIn: https://linkedin.com/in/nishita-trivedi-306956347/

## License

This project was developed as part of a Web Development Internship project.
