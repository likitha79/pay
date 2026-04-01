import mongoose from 'mongoose';
import dotenv from 'dotenv';
dotenv.config();

const connectDB = async () => {
    try {
        mongoose.set('strictQuery', false);
        // Sometimes Node 18+ DNS resolution fails on Windows for SRV records.
        // We ensure IPv4 is prioritized and generic timeout handled.
        const conn = await mongoose.connect(process.env.MONGODB_URI || 'mongodb+srv://likithatatineni7:Tsuneetha@cluster0.decr1uz.mongodb.net/', {
            family: 4, // Force IPv4
            serverSelectionTimeoutMS: 5000
        });
        console.log(`MongoDB Connected: ${conn.connection.host}`);
    } catch (error: any) {
        console.error(`Error connecting to MongoDB: ${error.message}`);
        process.exit(1);
    }
};

export default connectDB;
