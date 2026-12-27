const asyncHandler = require("../middleware/asyncHandler");
const productModel = require("../model/productModel"); 
const cartModel = require("../model/cartModel");
const axios = require("axios");
const bcrypt = require("bcryptjs");
const sendToken = require("../utils/jwt");
const mongoose = require("mongoose");

const appRoot = require('app-root-path');

const winston = require('winston');

var morgan = require('morgan')


const options = {
  file: {
    level: "debug",
    filename: `${appRoot}/logs/app.log`,
    handleExceptions: true,
    maxsize: 5242880, // 5MB
    maxFiles: 5,
    format: winston.format.combine(
      winston.format.timestamp(),
      winston.format.json()
    ),
  },
  console: {
    level: "debug",
    handleExceptions: true,
    format: winston.format.combine(
      winston.format.colorize(),
      winston.format.simple()
    ),
  },
};
// instantiate a new Winston Logger with the settings defined above
const logger = winston.createLogger({
  transports: [
    new winston.transports.File(options.file),
    new winston.transports.Console(options.console),
  ],
  exitOnError: false, // do not exit on handled exceptions
});

const getAllProducts = async (req, res) => {
  logger.info("Fetching products from MongoDB product database");

  try {
    const productDatabase = mongoose.connection.useDb("product");
    const productDatabaseModel = productDatabase.model("Product", productModel.schema);
    const storedProducts = await productDatabaseModel.find().lean();

    const normalizedProducts = storedProducts.map((product) => ({
      ...product,
      title: product.title || product.name || "Untitled product",
      image: product.thumbnail || product.image || product.images?.[0] || "",
      rating: typeof product.rating === "number"
        ? { rate: product.rating, count: product.stock || 0 }
        : product.rating || { rate: 0, count: 0 },
    }));

    console.log("MongoDB products fetched:", normalizedProducts.length);
    return res.status(200).json(normalizedProducts);
  } catch (error) {
    console.error("Error fetching MongoDB products:", error.message);
    return res.status(500).json({ message: "Failed to fetch products." });
  }
};

/**
 * @swagger
 * /api/setAllProducts:
 *   get:
 *     summary: Retrieve a list of users
 *     description: Retrieve a list of users from the database.
 *     tags:
 *       - Users
 *     produces:
 *       - application/json
 *     responses:
 *       200:
 *         description: An array of user objects.
 *         content:
 *           application/json:
 *             schema:
 *               type: array 
 *       500:
 *         description: Server error.
 */
const setAllProducts = async (req, res) => {
 
  try {
    const usersData = [1,2,3];
    res.status(200).json(usersData);
  } catch (error) {
    res.status(500).json({ message: 'Server error', error: error.message });
  }
};


const addCart = asyncHandler(async (req, res) => {
  const { userId } = req;
  const product = req.body?.product;

  if (!product || product.id == null) {
    res.status(400);
    throw new Error("Product data is required");
  }

  const normalizedProduct = {
    id: Number(product.id),
    title: product.title || "Untitled product",
    price: Number(product.price) || 0,
    description: product.description || "No description available",
    rating: {
      rate: Number(product.rating?.rate) || 0,
      count: Number(product.rating?.count) || 0,
    },
    category: product.category || "Other",
    image: product.image || "https://placehold.co/600x600?text=Product",
  }; 

  if (!Number.isFinite(normalizedProduct.id)) {
    res.status(400);
    throw new Error("Valid product id is required");
  }

  const { id } = normalizedProduct;
  const cart = await cartModel.findOne({ user: userId });
  if (cart) {
    const productExist = cart.cartItems.findIndex(
      (item) => item.product.id == id
    );
    if (productExist !== -1) {
      await cartModel.findOneAndUpdate(
        { user: userId, "cartItems.product.id": id },
        { $inc: { "cartItems.$.quantity": 1 } },
        { new: true }
      );
      const updatedProduct = await cartModel.findOne({ user: userId });
      res.status(200).json({
        message: "Added Cart",
        total: updatedProduct?.cartItems?.length,
      });
    } else {
      const addNewProduct = await cartModel.findOneAndUpdate(
        { user: userId },
        { $push: { cartItems: { product: normalizedProduct } } },
        { new: true }
      );
      res.status(200).json({
        message: "Added Cart",
        total: addNewProduct?.cartItems?.length,
      });
    }
  } else {
    const createdCart = await cartModel.create({
      user: userId,
      cartItems: [{ product: normalizedProduct }],
    });
    res.status(200).json({
      message: "Added Cart",
      total: createdCart?.cartItems?.length,
    });
  }
});

const removeCart = asyncHandler(async (req, res) => {
  const { userId } = req;
  const { id } = req.body;
  const cart = await cartModel.findOne({
    user: userId,
    "cartItems.product.id": id,
  });
  if (cart) {
    const response = await cartModel.findOneAndUpdate(
      {
        user: userId,
        "cartItems.product.id": id,
      },
      { $pull: { cartItems: { "product.id": id } } },
      { new: true }
    );
    res.status(200).json({
      message: "Item removed from cart",
      total: response?.cartItems?.length,
    });
  } else {
    res.status(404);
    throw new Error("item not found");
  }
});

const addCartQty = asyncHandler(async (req, res) => {
  const { userId } = req;
  const { productId } = req.body;
  const cart = await cartModel.findOne({
    user: userId,
    "cartItems.product.id": productId,
  });
  if (cart) {
    await cartModel.findOneAndUpdate(
      { user: userId, "cartItems.product.id": productId },
      { $inc: { "cartItems.$.quantity": 1 } },
      { new: true }
    );
    res.status(200).json({ message: "Added qty" });
  } else {
    res.status(404);
    throw new Error("Item not found");
  }
});

const decreaseCartQty = asyncHandler(async (req, res) => {
  const { userId } = req;
  const { productId } = req.body;
  const cart = await cartModel.findOne({
    user: userId,
    "cartItems.product.id": productId,
  });
  if (cart) {
    await cartModel.findOneAndUpdate(
      { user: userId, "cartItems.product.id": productId },
      { $inc: { "cartItems.$.quantity": -1 } },
      { new: true }
    );
    res.status(200).json({ message: "Decreased qty" });
  } else {
    res.status(404);
    throw new Error("Item not found");
  }
});

const getUserCart = asyncHandler(async (req, res) => {
  const { userId } = req;
  const cart = await cartModel.findOne({ user: userId });
  if (!cart) {
    res.status(404);
    throw new Error("Item not found");
  } else {
    res.status(200).json(cart);
  }
});

const getCartNumber = asyncHandler(async (req, res) => {
  const { userId } = req;
  const resPonse = await cartModel.findOne({ user: userId });
  if (resPonse) {
    res.status(200).json(resPonse?.cartItems.length);
  } else res.status(200).json(0);
});

const getProductById = async (req, res) => {
  try {
    const { id } = req.params;
    const productDatabase = mongoose.connection.useDb("product");
    const productDatabaseModel = productDatabase.model("Product", productModel.schema);
    const product = await productDatabaseModel.findOne({ id: Number(id) }).lean();

    if (!product) {
      return res.status(404).json({ message: "Product not found." });
    }

    return res.status(200).json({
      ...product,
      title: product.title || product.name || "Untitled product",
      image: product.thumbnail || product.image || product.images?.[0] || "",
      rating: typeof product.rating === "number"
        ? { rate: product.rating, count: product.stock || 0 }
        : product.rating || { rate: 0, count: 0 },
    });
  } catch (error) {
    console.error("Error fetching product:", error.message);
    return res.status(500).json({ message: "Failed to fetch product." });
  }
};

module.exports = {
  addCart,
  removeCart,
  decreaseCartQty,
  addCartQty,
  getUserCart,
  getCartNumber,
  getAllProducts, 
  getProductById,
  setAllProducts
  
};
