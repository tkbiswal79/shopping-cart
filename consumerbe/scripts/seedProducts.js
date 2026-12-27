require("dotenv").config({ path: require("path").join(__dirname, "..", ".env") });

const axios = require("axios");
const mongoose = require("mongoose");
const productModel = require("../model/productModel");

const seedProducts = async () => {
  try {
    await mongoose.connect(process.env.MONGODB_URI, {
      dbName: "product",
      serverSelectionTimeoutMS: 5000,
    });

    const response = await axios.get("https://dummyjson.com/products", {
      params: { limit: 0 },
    });

    const products = Array.isArray(response.data?.products)
      ? response.data.products
      : [];

    if (!products.length) {
      throw new Error("DummyJSON returned no products");
    }

    let created = 0;
    let updated = 0;

    for (const product of products) {
      const result = await productModel.updateOne(
        { id: product.id },
        {
          $set: {
            ...product,
            title: product.title || product.name || "Untitled product",
            name: product.title || product.name || "Untitled product",
            image: product.thumbnail || product.images?.[0] || "",
          },
        },
        { upsert: true, runValidators: true }
      );

      if (result.upsertedCount) created += 1;
      if (result.modifiedCount) updated += 1;
    }

    const total = await productModel.countDocuments();
    console.log(`DummyJSON products seeded: ${created} created, ${updated} updated, ${total} total`);
  } catch (error) {
    console.error("Product seeding failed:", error.message);
    process.exitCode = 1;
  } finally {
    await mongoose.disconnect();
  }
};

seedProducts();
