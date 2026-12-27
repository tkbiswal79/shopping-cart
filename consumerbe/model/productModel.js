const mongoose = require("mongoose");

const productSchema = new mongoose.Schema(
  {
    id: { type: Number, required: true, unique: true },
    title: { type: String, required: true },
    name: String,
    description: String,
    price: Number,
    discountPercentage: Number,
    rating: mongoose.Schema.Types.Mixed,
    stock: Number,
    brand: String,
    category: String,
    thumbnail: String,
    image: String,
    images: [String],
  },
  { timestamps: true }
);

module.exports = mongoose.model("Product", productSchema);