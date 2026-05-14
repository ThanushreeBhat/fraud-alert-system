const express = require("express");
const http = require("http");
const { Server } = require("socket.io");
const cors = require("cors");

const app = express();

app.use(express.json());
app.use(cors());

const server = http.createServer(app);

const io = new Server(server, {
  cors: {
    origin: "*",
  },
});


// In-memory databases
const users = [];
const transactions = [];
const alerts = [];


// SOCKET.IO CONNECTION
io.on("connection", (socket) => {
  console.log("Client connected:", socket.id);

  // Join user room
  socket.on("join_user_room", (user_id) => {
    socket.join(user_id);
    console.log(`User joined room: ${user_id}`);
  });

  socket.on("disconnect", () => {
    console.log("Client disconnected");
  });
});


// CREATE USER API
app.post("/users", (req, res) => {
  const { user_id, name } = req.body;

  if (!user_id || !name) {
    return res.status(400).json({
      message: "user_id and name required",
    });
  }

  const existingUser = users.find((u) => u.user_id === user_id);

  if (existingUser) {
    return res.status(400).json({
      message: "User already exists",
    });
  }

  const user = {
    user_id,
    name,
  };

  users.push(user);

  res.status(201).json({
    message: "User created",
    user,
  });
});


// CREATE TRANSACTION API
app.post("/transactions", (req, res) => {
  const {
    txn_id,
    user_id,
    amount,
    location,
    timestamp,
  } = req.body;

  // Validate user
  const user = users.find((u) => u.user_id === user_id);

  if (!user) {
    return res.status(404).json({
      message: "Invalid user_id",
    });
  }

  // Create transaction
  const transaction = {
    txn_id,
    user_id,
    amount,
    location,
    timestamp,
  };

  transactions.push(transaction);

  let fraudDetected = false;
  let fraudMessage = "";

  // Condition 1: Amount > 50000
  if (amount > 50000) {
    fraudDetected = true;
    fraudMessage = "High amount transaction detected";
  }

  // Get previous transaction of user
  const previousTransactions = transactions.filter(
    (t) =>
      t.user_id === user_id &&
      t.txn_id !== txn_id
  );

  if (previousTransactions.length > 0) {
    const lastTransaction =
      previousTransactions[previousTransactions.length - 1];

    // Condition 2: Location changed
    if (lastTransaction.location !== location) {
      fraudDetected = true;
      fraudMessage =
        "Transaction from unusual location detected";
    }
  }

  // If fraud found
  if (fraudDetected) {

    const alert = {
      alert_id: alerts.length + 1,
      txn_id,
      message: fraudMessage,
    };

    alerts.push(alert);

    // Emit event to specific user room
    io.to(user_id).emit("fraud_alert", {
      txn_id,
      message: fraudMessage,
      amount,
      location,
    });

    console.log("Fraud Alert Sent");
  }

  res.status(201).json({
    message: "Transaction created",
    fraudDetected,
    transaction,
  });
});


app.get("/", (req, res) => {
  res.send("Fraud Alert System Running");
});


const PORT = 3000;

server.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});