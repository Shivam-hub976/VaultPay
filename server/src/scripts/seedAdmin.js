import '../config/dns.js';
import 'dotenv/config';
import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import connectDB from '../config/db.js';
import User from '../models/User.js';

const seedAdmin = async () => {
  await connectDB();

  const name = process.env.ADMIN_NAME || 'Evelyn Croft';
  const email = (process.env.ADMIN_EMAIL || 'evelyn.croft@nexuscorp.com').toLowerCase().trim();
  const password = process.env.ADMIN_PASSWORD;

  if (!password || password.length < 8) {
    console.error('[VaultPay Seed] Fatal: ADMIN_PASSWORD must be set in .env (min 8 chars).');
    await mongoose.connection.close();
    process.exit(1);
  }

  try {
    const existingAdmin = await User.findOne({ email });

    if (existingAdmin) {
      console.log(`[VaultPay Seed] Admin already exists: ${existingAdmin.email} (role: ${existingAdmin.role})`);
    } else {
      const hashedPassword = await bcrypt.hash(password, 12);
      const admin = await User.create({
        name,
        companyName: 'Nexus Corporate Services',
        email,
        password: hashedPassword,
        role: 'admin',
      });
      console.log(`[VaultPay Seed] Created Admin: ${admin.name} <${admin.email}>`);
    }
  } catch (error) {
    console.error('[VaultPay Seed] Failed:', error.message);
    process.exitCode = 1;
  } finally {
    await mongoose.connection.close();
  }
};

seedAdmin();