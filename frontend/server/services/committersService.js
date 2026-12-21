// [Commity Phase 2: Implement] committersService.js
const logger = require('../utils/logger');
const GitHubRankingService = require('./githubRankingService');

/**
 * Regional ranking service (Commity Native Engine)
 * Manages 3-category developer rankings natively from verified GitHub GraphQL data:
 * 1. All (Public + Private) -> countryRankAll
 * 2. Contributions (Public only) -> countryRankPublic
 * 3. Commits -> countryRankCommits
 *
 * Fully replaces legacy committers.top external dependencies with Commity's own
 * live & snapshot ranking pipeline.
 */
class CommittersService {
  /**
   * Normalize country name to consistent key
   * e.g. "Pakistan" -> "pakistan", "United States" -> "united_states"
   */
  static normalizeCountryKey(countryName) {
    if (!countryName || typeof countryName !== 'string') return null;
    const clean = countryName.trim().toLowerCase();
    const map = {
      'pakistan': 'pakistan',
      'united states': 'united_states',
      'usa': 'united_states',
      'india': 'india',
      'germany': 'germany',
      'france': 'france',
      'canada': 'canada',
      'japan': 'japan',
      'united kingdom': 'united_kingdom',
      'uk': 'united_kingdom',
      'singapore': 'singapore',
      'brazil': 'brazil',
      'netherlands': 'netherlands',
      'australia': 'australia',
      'china': 'china',
    };
    return map[clean] || clean.replace(/\s+/g, '_');
  }

  /**
   * Get verified ranks for a specific user using Commity's native calculation engine
   * @param {string|object} usernameOrUser
   * @param {string} countryName
   * @returns {Promise<object|null>}
   */
  static async getUserRanks(usernameOrUser, countryName = 'pakistan') {
    return await GitHubRankingService.calculateUserRanks(usernameOrUser, countryName);
  }

  /**
   * Synchronize and recalculate a region's 3-category rankings using Commity's native engine
   * @param {string} countryKey
   * @param {string} countryName
   */
  static async syncRegion(countryKey = 'pakistan', countryName = 'Pakistan') {
    const regionName = countryName || countryKey || 'Pakistan';
    logger.info(`📥 [CommittersService] Synchronizing Commity native 3-category rankings for '${regionName}'...`);
    return await GitHubRankingService.recalculateAllRegionalRanks(regionName);
  }
}

module.exports = CommittersService;
