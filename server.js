// server.js
const express = require("express");
const cors = require("cors");
const { Sequelize, DataTypes } = require("sequelize");
const path = require("path");

const app = express();
app.use(express.json());
app.use(cors());

// --- DATABASE CONFIGURATION ---
const sequelize = new Sequelize({
  dialect: "sqlite",
  storage: path.join(__dirname, "database.sqlite"),
  logging: false,
});

// --- MODELS & SCHEMAS ---
const User = sequelize.define("User", {
  username: { type: DataTypes.STRING, allowNull: false, unique: true },
  email: { type: DataTypes.STRING, allowNull: false, unique: true },
  password: { type: DataTypes.STRING, allowNull: false },
});

const Post = sequelize.define("Post", {
  content: { type: DataTypes.TEXT, allowNull: false },
});

// --- RELATIONSHIPS (JOINS) ---
User.hasMany(Post, { foreignKey: "authorId" });
Post.belongsTo(User, { as: "author", foreignKey: "authorId" });

// Many-to-Many Relationship for Likes
Post.belongsToMany(User, { through: "PostLikes", as: "LikedBy" });
User.belongsToMany(Post, { through: "PostLikes", as: "LikedPosts" });

// Many-to-Many Relationship for Followers
User.belongsToMany(User, {
  through: "Followers",
  as: "FollowersList",
  foreignKey: "userId",
});
User.belongsToMany(User, {
  through: "Followers",
  as: "FollowingList",
  foreignKey: "followerId",
});

// --- API ENDPOINTS ---

// Create a new post
app.post("/api/posts", async (req, res) => {
  try {
    const { authorId, content } = req.body;
    const post = await Post.create({ authorId, content });
    res.status(201).json(post);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Get all posts (Feed Matrix)
app.get("/api/posts", async (req, res) => {
  try {
    const posts = await Post.findAll({
      include: [
        { model: User, as: "author", attributes: ["id", "username"] },
        { model: User, as: "LikedBy", attributes: ["id"] },
      ],
      order: [["createdAt", "DESC"]],
    });

    const formattedPosts = posts.map((p) => ({
      _id: p.id,
      content: p.content,
      author: {
        username: p.author ? p.author.username : "Unknown User",
        _id: p.authorId,
      },
      likes: p.LikedBy || [],
    }));

    res.json(formattedPosts);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Like/Unlike a post
app.post("/api/posts/:id/like", async (req, res) => {
  try {
    const { userId } = req.body;
    const post = await Post.findByPk(req.params.id);
    const user = await User.findByPk(userId);

    if (await post.hasLikedBy(user)) {
      await post.removeLikedBy(user);
    } else {
      await post.addLikedBy(user);
    }
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Follow/Unfollow a user
app.post("/api/users/:id/follow", async (req, res) => {
  try {
    const targetUser = await User.findByPk(req.params.id);
    const currentUser = await User.findByPk(req.body.userId);

    if (await currentUser.hasFollowingList(targetUser)) {
      await currentUser.removeFollowingList(targetUser);
    } else {
      await currentUser.addFollowingList(targetUser);
    }
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// --- ENGINE INITIALIZATION & DATA SEEDING ---
sequelize
  .sync()
  .then(async () => {
    const userCount = await User.count();
    if (userCount === 0) {
      // Seed real professional nodes
      const user1 = await User.create({
        id: 1,
        username: "Aarav Mehta",
        email: "aarav@nexis.io",
        password: "password123",
      });

      const user2 = await User.create({
        id: 2,
        username: "Elena Rostova",
        email: "elena@nexis.io",
        password: "password123",
      });

      const user3 = await User.create({
        id: 3,
        username: "Dr. Devendra Raj",
        email: "draj@nexis.io",
        password: "password123",
      });

      // Seed interactive platform traffic
      await Post.create({
        authorId: user2.id,
        content:
          "Excited to announce that our team just deployed our new real-time distributed data ledger. Scaling architecture seamlessly without server overhead feels incredible! 🚀 #WebDev #SystemDesign",
      });

      await Post.create({
        authorId: user3.id,
        content:
          "Just finished reviewing the latest benchmarks for native JavaScript engines. The progress in compiler efficiency and runtime execution optimization this past year is remarkable.",
      });

      // Preset native connections
      await user1.addFollowingList(user2);
      await user1.addFollowingList(user3);

      console.log("Nexis Professional Database Configured and Seeded.");
    }

    app.listen(3000, () => {
      console.log("Server running on port 3000 & SQLite database synced!");
    });
  })
  .catch((err) => console.error("Database sync error:", err));
