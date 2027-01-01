import { handleRequest } from '@/server/adapter';
const AnalyticsController = require('@/server/controllers/analyticsController');

export async function GET(request) {
  return handleRequest(AnalyticsController.getRepoHealth, request);
}
