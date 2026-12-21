// [Commity Phase 2: Implement] route.js
import { NextResponse } from 'next/server';
import mongoose from 'mongoose';

const DB_STATE = {
  0: 'disconnected',
  1: 'connected',
  2: 'connecting',
  3: 'disconnecting',
};

export async function GET() {
  const readyState = mongoose.connection?.readyState ?? 0;
  return NextResponse.json({
    status: 'ok',
    database: DB_STATE[readyState] || 'unknown',
    environment: process.env.NODE_ENV || 'development',
    timestamp: new Date().toISOString(),
  });
}
