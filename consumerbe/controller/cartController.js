const asyncHandler = require("../middleware/asyncHandler");
const productModel = require("../model/productModel"); 
const cartModel = require("../model/cartModel");
const axios = require("axios");
const bcrypt = require("bcryptjs");
const sendToken = require("../utils/jwt");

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
  logger.info("Fetching products from DummyJSON");

  try {
    const internalProducts = await productModel.find();
    const externalResponse = await axios.get("https://dummyjson.com/products", {
      params: { limit: 100 },
    });

    const dummyProducts = Array.isArray(externalResponse.data?.products)
      ? externalResponse.data.products
      : [];

    const normalizedProducts = dummyProducts.map((product) => {
      const image = product.thumbnail || product.images?.[0] || "";
      return {
        ...product,
        image,
        rating: {
          rate: Number(product.rating) || 0,
          count: Number(product.stock) || 0,
        },
      };
    });

    const normalizedInternalProducts = internalProducts.map((product) => {
      const plainProduct = product.toObject ? product.toObject() : product;
      return {
        ...plainProduct,
        title: plainProduct.title || plainProduct.name || "Untitled product",
        image: plainProduct.image || plainProduct.thumbnail || "",
        rating: typeof plainProduct.rating === "number"
          ? { rate: plainProduct.rating, count: plainProduct.stock || 0 }
          : plainProduct.rating || { rate: 0, count: 0 },
      };
    });

    console.log("DummyJSON products fetched:", normalizedProducts.length);
    return res.status(200).json([...normalizedInternalProducts, ...normalizedProducts]);
  } catch (error) {
    console.error("Error fetching DummyJSON products:", error.message);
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
    const externalResponse = await axios.get(`https://dummyjson.com/products/${encodeURIComponent(id)}`);
    const product = externalResponse.data;

    return res.status(200).json({
      ...product,
      image: product.thumbnail || product.images?.[0] || "",
      rating: {
        rate: Number(product.rating) || 0,
        count: Number(product.stock) || 0,
      },
    });
  } catch (error) {
    console.error("Error fetching DummyJSON product:", error.message);
    return res.status(error.response?.status || 500).json({ message: "Product not found." });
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
