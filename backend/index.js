const express = require("express");
const cors = require("cors");
const rateLimit = require("express-rate-limit");
const { GoogleGenAI } = require("@google/genai");
const mongoose = require("mongoose");
const http = require("http");
const { Server } = require("socket.io");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
require("dotenv").config();

const app = express();
const server = http.createServer(app);

const PORT = process.env.PORT || 5000;
const JWT_SECRET = process.env.JWT_SECRET;

const FRONTEND_URL =
  process.env.FRONTEND_URL || "http://localhost:3000";

// -------------------- CORS & MIDDLEWARE --------------------

const corsOptions = {

  origin: [
  FRONTEND_URL,
  "https://ai-chatbot-frontend-zbcl.onrender.com",
  "http://localhost:3000",
  "http://localhost:3001",

  ],
  methods: ["GET", "POST", "PATCH"],
};

const io = new Server(server, {
  cors: corsOptions,
});

app.use(cors(corsOptions));
app.use(express.json({ limit: "10kb" }));

// -------------------- RATE LIMITING --------------------

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 10,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    message: "Too many attempts. Try again later.",
  },
});

const chatLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 20,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    message: "Too many messages. Try again later.",
  },
});

// Socket.IO rate limit: 20 messages per user per minute
const socketMessageLimits = new Map();

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
});

const AI_UNAVAILABLE_REPLY = "AI reply is unavailable";

const allowedCategories = [
  "fitness",
  "career",
  "financial",
  "casual",
  "professional",
  "creative",
  "education",
  "technology",
  "travel",
  "food",
  "entertainment",
];

function getCategoryInstructions(category) {
  const instructions = {
    fitness: "You are a helpful fitness and wellness assistant.",
    career: "You are a helpful career guidance assistant.",
    financial:
      "You are a helpful financial education assistant. Do not claim to be a professional financial advisor.",
    casual: "You are a friendly assistant for casual conversations.",
    professional:
      "You are a professional assistant. Give clear and polite answers.",
    creative:
      "You are a creative assistant who helps with ideas and writing.",
    education: "You are a helpful education and study assistant.",
    technology:
      "You are a helpful technology and programming assistant.",
    travel: "You are a helpful travel planning assistant.",
    food: "You are a helpful food and cooking assistant.",
    entertainment:
      "You are a helpful entertainment assistant.",
  };

  return instructions[category] || instructions.casual;
}

// -------------------- DATABASE MODELS --------------------

const userSchema = new mongoose.Schema({
  name: {
    type: String,
    required: true,
    trim: true,
  },
  email: {
    type: String,
    required: true,
    unique: true,
    lowercase: true,
    trim: true,
  },
  password: {
    type: String,
    required: true,
  },
});

const User = mongoose.model("User", userSchema);

const messageSchema = new mongoose.Schema({
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "User",
    required: true,
  },
  message: {
    type: String,
    required: true,
  },
  reply: {
    type: String,
    default: "",
  },
  category: {
    type: String,
    default: "casual",
  },
  rating: {
    type: Number,
    min: 1,
    max: 5,
    default: null,
  },
  feedback: {
    type: String,
    default: "",
    maxlength: 500,
  },
  createdAt: {
    type: Date,
    default: Date.now,
  },
});

const Message = mongoose.model("Message", messageSchema);

// -------------------- AUTHENTICATION --------------------

function createToken(user) {
  return jwt.sign(
    {
      id: user._id.toString(),
      email: user.email,
    },
    JWT_SECRET,
    { expiresIn: "7d" }
  );
}

function authenticateToken(req, res, next) {
  const authHeader = req.headers.authorization;

  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    return res.status(401).json({
      message: "Please login first.",
    });
  }

  const token = authHeader.split(" ")[1];

  try {
    req.user = jwt.verify(token, JWT_SECRET);
    next();
  } catch (error) {
    return res.status(401).json({
      message: "Invalid or expired token. Please login again.",
    });
  }
}

// -------------------- GEMINI RESPONSE --------------------

// -------------------- GEMINI RESPONSE --------------------

async function getAIReply(message, category) {
  try {
    console.log("Sending message to Gemini...");

    const response = await ai.models.generateContent({
      model: "gemini-3.5-flash-lite",
      contents: message,
      config: {
        systemInstruction: getCategoryInstructions(category),
      },
    });

    console.log("Gemini response received");

    return (
      response.text ||
      "Sorry, I could not generate a response."
    );
  } catch (error) {
    console.error("Gemini API Error:", error.message);
    throw error;
  }
}

// -------------------- BASIC ROUTES --------------------
app.get("/", (req, res) => {
  res.send("AI Chatbot Backend is running!");
});

// -------------------- SIGNUP --------------------

app.post("/signup", authLimiter, async (req, res) => {
  try {
    const { name, email, password } = req.body;

    if (
      typeof name !== "string" ||
      typeof email !== "string" ||
      typeof password !== "string" ||
      !name.trim() ||
      !email.trim() ||
      !password
    ) {
      return res.status(400).json({
        message: "Name, email and password are required.",
      });
    }

    const existingUser = await User.findOne({
      email: email.toLowerCase().trim(),
    });

    if (existingUser) {
      return res.status(409).json({
        message: "Email already registered.",
      });
    }

    const hashedPassword = await bcrypt.hash(password, 10);

    const user = await User.create({
      name: name.trim(),
      email: email.toLowerCase().trim(),
      password: hashedPassword,
    });

    const token = createToken(user);

    res.status(201).json({
      message: "Signup successful.",
      token,
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
      },
    });
  } catch (error) {
    console.error("Signup error:", error.message);

    res.status(500).json({
      message: "Signup failed.",
    });
  }
});

// -------------------- LOGIN --------------------

app.post("/login", authLimiter, async (req, res) => {
  try {
    const { email, password } = req.body;

    if (
      typeof email !== "string" ||
      typeof password !== "string" ||
      !email.trim() ||
      !password
    ) {
      return res.status(400).json({
        message: "Email and password are required.",
      });
    }

    const user = await User.findOne({
      email: email.toLowerCase().trim(),
    });

    if (!user) {
      return res.status(401).json({
        message: "Invalid email or password.",
      });
    }

    const passwordMatch = await bcrypt.compare(
      password,
      user.password
    );

    if (!passwordMatch) {
      return res.status(401).json({
        message: "Invalid email or password.",
      });
    }

    const token = createToken(user);

    res.json({
      message: "Login successful.",
      token,
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
      },
    });
  } catch (error) {
    console.error("Login error:", error.message);

    res.status(500).json({
      message: "Login failed.",
    });
  }
});

// -------------------- CHAT API --------------------

app.post(
  "/chat",
  chatLimiter,
  authenticateToken,
  async (req, res) => {
    let savedMessage = null;

    try {
      const { message, category } = req.body;

      if (
        typeof message !== "string" ||
        !message.trim()
      ) {
        return res.status(400).json({
          message: "Message cannot be empty.",
        });
      }

      if (message.trim().length > 2000) {
        return res.status(400).json({
          message: "Message cannot exceed 2000 characters.",
        });
      }

      if (!allowedCategories.includes(category)) {
        return res.status(400).json({
          message: "Please select a valid category.",
        });
      }

      savedMessage = await Message.create({
        userId: req.user.id,
        message: message.trim(),
        category,
      });

      const reply = await getAIReply(
        message.trim(),
        category
      );

      savedMessage.reply = reply;
      await savedMessage.save();

      res.json({
        messageId: savedMessage._id,
        message: savedMessage.message,
        reply: savedMessage.reply,
        category: savedMessage.category,
        rating: savedMessage.rating,
        feedback: savedMessage.feedback,
      });
    } catch (error) {
      console.error("Chat error:", error.message);

      if (savedMessage) {
        try {
          savedMessage.reply = AI_UNAVAILABLE_REPLY;
          await savedMessage.save();

          return res.json({
            messageId: savedMessage._id,
            message: savedMessage.message,
            reply: savedMessage.reply,
            category: savedMessage.category,
            rating: savedMessage.rating,
            feedback: savedMessage.feedback,
          });
        } catch (saveError) {
          console.error(
            "Fallback save error:",
            saveError.message
          );
        }
      }

      res.status(500).json({
        message: "Unable to save your message. Please try again.",
      });
    }
  }
);

// -------------------- CHAT HISTORY --------------------

app.get("/history", authenticateToken, async (req, res) => {
  try {
    const category = req.query.category;

    if (category && !allowedCategories.includes(category)) {
      return res.status(400).json({
        message: "Please select a valid category.",
      });
    }

    const filter = {
      userId: req.user.id,
    };

    if (category) {
      filter.category = category;
    }

    const history = await Message.find(filter)
      .sort({ createdAt: 1, _id: 1 })
      .limit(50);

    res.json(history);
  } catch (error) {
    console.error("History error:", error.message);

    res.status(500).json({
      message: "Unable to load chat history.",
    });
  }
});

// -------------------- RESPONSE RATING & FEEDBACK --------------------

app.patch(
  "/feedback/:id",
  authenticateToken,
  async (req, res) => {
    try {
      const { rating, feedback } = req.body;
      const messageId = req.params.id;

      if (!mongoose.Types.ObjectId.isValid(messageId)) {
        return res.status(400).json({
          message: "Invalid message ID.",
        });
      }

      if (
        !Number.isInteger(rating) ||
        rating < 1 ||
        rating > 5
      ) {
        return res.status(400).json({
          message: "Rating must be a number from 1 to 5.",
        });
      }

      if (
        feedback !== undefined &&
        typeof feedback !== "string"
      ) {
        return res.status(400).json({
          message: "Feedback must be text.",
        });
      }

      const feedbackText = (feedback || "").trim();

      if (feedbackText.length > 500) {
        return res.status(400).json({
          message: "Feedback cannot exceed 500 characters.",
        });
      }

      const updatedMessage = await Message.findOneAndUpdate(
        {
          _id: messageId,
          userId: req.user.id,
        },
        {
          rating,
          feedback: feedbackText,
        },
        {
          new: true,
          runValidators: true,
        }
      );

      if (!updatedMessage) {
        return res.status(404).json({
          message: "Message not found.",
        });
      }

      res.json({
        message: "Feedback submitted successfully.",
        rating: updatedMessage.rating,
        feedback: updatedMessage.feedback,
      });
    } catch (error) {
      console.error("Feedback error:", error.message);

      res.status(500).json({
        message: "Unable to submit feedback.",
      });
    }
  }
);

// -------------------- SOCKET.IO AUTH --------------------

io.use((socket, next) => {
  const token = socket.handshake.auth?.token;

  if (!token) {
    return next(new Error("Authentication required."));
  }

  try {
    socket.user = jwt.verify(token, JWT_SECRET);
    next();
  } catch (error) {
    next(new Error("Invalid or expired token."));
  }
});

// -------------------- SOCKET.IO CHAT --------------------

io.on("connection", (socket) => {
  console.log("User connected:", socket.user.id);

  socket.on("chat_message", async (data) => {
    let savedMessage = null;

    try {
      const userId = socket.user.id;
      const now = Date.now();

      let limitData = socketMessageLimits.get(userId);

      if (!limitData || now > limitData.resetAt) {
        limitData = {
          count: 0,
          resetAt: now + 60 * 1000,
        };
      }

      if (limitData.count >= 20) {
        return socket.emit("chat_error", {
          message: "Too many messages. Please try again later.",
        });
      }

      limitData.count++;
      socketMessageLimits.set(userId, limitData);

      const { message, category } = data || {};

      if (
        typeof message !== "string" ||
        !message.trim()
      ) {
        return socket.emit("chat_error", {
          message: "Message cannot be empty.",
        });
      }

      if (message.trim().length > 2000) {
        return socket.emit("chat_error", {
          message: "Message cannot exceed 2000 characters.",
        });
      }

      if (!allowedCategories.includes(category)) {
        return socket.emit("chat_error", {
          message: "Please select a valid category.",
        });
      }

      savedMessage = await Message.create({
        userId: socket.user.id,
        message: message.trim(),
        category,
      });

      const reply = await getAIReply(
        message.trim(),
        category
      );

      savedMessage.reply = reply;
      await savedMessage.save();

      socket.emit("chat_reply", {
        messageId: savedMessage._id,
        message: savedMessage.message,
        reply: savedMessage.reply,
        category: savedMessage.category,
        rating: savedMessage.rating,
        feedback: savedMessage.feedback,
      });
    } catch (error) {
      console.error("Socket chat error:", error.message);

      if (savedMessage) {
        try {
          savedMessage.reply = AI_UNAVAILABLE_REPLY;
          await savedMessage.save();

          socket.emit("chat_reply", {
            messageId: savedMessage._id,
            message: savedMessage.message,
            reply: savedMessage.reply,
            category: savedMessage.category,
            rating: savedMessage.rating,
            feedback: savedMessage.feedback,
          });

          return;
        } catch (saveError) {
          console.error(
            "Fallback save error:",
            saveError.message
          );
        }
      }

      socket.emit("chat_error", {
        message: "Unable to save your message. Please try again.",
      });
    }
  });

  socket.on("disconnect", () => {
    console.log("User disconnected:", socket.user.id);
  });
});

// -------------------- START SERVER --------------------

if (!JWT_SECRET) {
  console.error("JWT_SECRET is missing in .env");
  process.exit(1);
}

mongoose
  .connect(
    process.env.MONGODB_URI || process.env.MONGO_URI
  )
  .then(() => {
    console.log("MongoDB connected");

    server.listen(PORT, () => {
      console.log(`Server running on port ${PORT}`);
    });
  })
  .catch((error) => {
    console.error(
      "MongoDB connection error:",
      error.message
    );
  });