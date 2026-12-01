import mongoose from 'mongoose';

const connectDB = async () => {
  try {
    const conn = await mongoose.connect(process.env.MONGO_URI, {
      family: 4, // Force IPv4 to bypass flaky NAT64 (64:ff9b::) mobile IPv6 routes
      serverSelectionTimeoutMS: 10000, // Fail fast (10s) before frontend 15s timeout
      socketTimeoutMS: 45000,
    });

    console.log(`[VaultPay] MongoDB Connected: ${conn.connection.host}`);
  } catch (error) {
    console.error(`[VaultPay] MongoDB Connection Error: ${error.message}`);
    process.exit(1);
  }
};

export default connectDB;