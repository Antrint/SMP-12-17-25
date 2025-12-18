// Portfolio Risk Scoring Tab Logic (Admin Only)

let riskScoreDistributionChartInstance = null;
let riskBySegmentChartInstance = null;

// Assumes `allLoans` is available.
// Assumes utility functions are available.

/**
 * Main function to calculate and display portfolio risk scores.
 */
function calculateRiskScores() {
    const loansToAnalyze = (typeof allLoans !== 'undefined' && Array.isArray(allLoans)) ? allLoans : [];
    if (loansToAnalyze.length === 0) {
        if(typeof showMessage === 'function') showMessage("No loan data available for risk scoring.", "info");
        // Destroy charts
        if (riskScoreDistributionChartInstance) riskScoreDistributionChartInstance.destroy();
        if (riskBySegmentChartInstance) riskBySegmentChartInstance.destroy();
        // Reset KPIs
        document.getElementById('overallRiskScore').innerHTML = '<span class="text-gray-400">--</span>';
        document.getElementById('lowRiskCount').textContent = '0';
        document.getElementById('mediumRiskCount').textContent = '0';
        document.getElementById('highRiskCount').textContent = '0';
        document.getElementById('criticalRiskCount').textContent = '0';
        // Clear risk factors and recommendations
        updateRiskFactorDisplays({ loanAge: [], paymentHistory: [], geographic: [] }); // Pass empty factors
        generateRiskMitigationRecommendations({ overallScore: 0, distribution: { critical: 0 } }); // Pass basic structure
        return;
    }

    const riskScores = calculatePortfolioRiskScores(loansToAnalyze);

    updateRiskScoreOverview(riskScores);
    updateRiskFactorDisplays(riskScores.riskFactors); // This needs more detailed data from calculatePortfolioRiskScores
    generateRiskScoreCharts(riskScores);
    generateRiskMitigationRecommendations(riskScores);

    if(typeof showMessage === 'function') showMessage("Portfolio risk scoring completed.", "success");
}

/**
 * Calculates risk scores for the entire portfolio.
 * @param {Array} loans - Array of all loans.
 * @returns {object} Aggregated risk score data.
 */
function calculatePortfolioRiskScores(loans) {
    const currentDate = new Date();
    const results = {
        overallScore: 0,
        distribution: { low: 0, medium: 0, high: 0, critical: 0 }, // Counts of loans in each category
        bySegment: {}, // { state: { totalScore: X, count: Y, average: Z } }
        riskFactors: { // Top contributing factors (example structure)
            loanAge: [{factor: "Over 3 years", count: 0, impact: 0.3}],
            paymentHistory: [{factor: "Multiple Missed Payments", count: 0, impact: 0.4}], // Placeholder
            geographic: [{factor: "High-Risk State (e.g. OH)", count: 0, impact: 0.1}]  // Placeholder
        },
        individualScores: [] // Array of { loan, score, factors }
    };

    let totalScoreSum = 0;
    let activeLoansCount = 0;

    // Example factor counting
    let ageOver3YearsCount = 0;
    let highRiskStateCount = 0; // Example for geographic

    loans.forEach(loan => {
        if (!loan.isPaid && !loan.isRefinanced && !loan.isDefaulted) { // Only active loans
            activeLoansCount++;
            const individualScoreDetail = calculateIndividualRiskScore(loan, currentDate);
            results.individualScores.push(individualScoreDetail);
            totalScoreSum += individualScoreDetail.score;

            if (individualScoreDetail.score < 30) results.distribution.low++;
            else if (individualScoreDetail.score < 50) results.distribution.medium++;
            else if (individualScoreDetail.score < 70) results.distribution.high++;
            else results.distribution.critical++;

            const segment = loan.state || 'Unknown';
            if (!results.bySegment[segment]) {
                results.bySegment[segment] = { totalScore: 0, count: 0, average: 0 };
            }
            results.bySegment[segment].totalScore += individualScoreDetail.score;
            results.bySegment[segment].count++;

            // Aggregate risk factors (simple example)
            individualScoreDetail.factors.forEach(factor => {
                if(factor.type === 'age' && factor.value === 'Over 3 years') ageOver3YearsCount++;
                // Add more factor aggregations as needed
            });
            // Count high-risk states based on risk adjustment score >= 7
            const stateRiskAdjustment = {'OH': 8, 'KY': 7, 'TN': 5, 'IL': 3, 'CO': 2};
            if ((stateRiskAdjustment[loan.state] || 1) >= 7) highRiskStateCount++;
        }
    });

    results.overallScore = activeLoansCount > 0 ? Math.round(totalScoreSum / activeLoansCount) : 0;
    Object.keys(results.bySegment).forEach(segment => {
        const seg = results.bySegment[segment];
        seg.average = seg.count > 0 ? Math.round(seg.totalScore / seg.count) : 0;
    });

    // Populate aggregated riskFactors (this is a simplified aggregation)
    results.riskFactors.loanAge[0].count = ageOver3YearsCount;
    results.riskFactors.geographic[0].count = highRiskStateCount;
    // Payment history would require actual payment data, which is not in current loan object.

    return results;
}

/**
 * Calculates an individual risk score for a single loan.
 * @param {object} loan - The loan object.
 * @param {Date} currentDate - The current date for calculations.
 * @returns {object} Details of the individual loan's risk score and contributing factors.
 */
function calculateIndividualRiskScore(loan, currentDate) {
    const loanDate = new Date(loan.loanDate + "T00:00:00");
    const daysOutstanding = Math.floor((currentDate - loanDate) / (1000 * 60 * 60 * 24));
    const payoffInfo = typeof calculateFullLoanDetails === 'function' ?
        calculateFullLoanDetails(loan, currentDate.toISOString().split('T')[0], false, false, null, true, null) :
        { totalPayoff: parseFloat(loan.loanAmount) || 0 };

    let score = 0;
    const factors = []; // To store text descriptions of factors

    // Factor 1: Loan Age (Max 40 points)
    if (daysOutstanding > 1095) { score += 40; factors.push({type:'age', value:'Over 3 years', weight: 40}); }
    else if (daysOutstanding > 730) { score += 30; factors.push({type:'age', value:'Over 2 years', weight: 30});}
    else if (daysOutstanding > 365) { score += 20; factors.push({type:'age', value:'Over 1 year', weight: 20}); }
    else if (daysOutstanding > 180) { score += 10; factors.push({type:'age', value:'Over 6 months', weight: 10});}

    // Factor 2: Loan Amount (Max 30 points)
    const principal = parseFloat(loan.loanAmount) || 0;
    if (principal > 5000) { score += 30; factors.push({type:'amount', value:'> $5k', weight: 30}); }
    else if (principal > 3000) { score += 20; factors.push({type:'amount', value:'> $3k', weight: 20}); }
    else if (principal > 1000) { score += 10; factors.push({type:'amount', value:'> $1k', weight: 10}); }

    // Factor 3: Interest Accumulation (Max 30 points) - How much interest has accrued relative to principal
    const interestRatio = principal > 0 ? (payoffInfo.totalPayoff - principal) / principal : 0;
    if (interestRatio > 1.5) { score += 30; factors.push({type:'interest', value:'Ratio >1.5x', weight: 30}); }
    else if (interestRatio > 1.0) { score += 20; factors.push({type:'interest', value:'Ratio >1.0x', weight: 20}); }
    else if (interestRatio > 0.5) { score += 10; factors.push({type:'interest', value:'Ratio >0.5x', weight: 10}); }

    // Factor 4: State-specific risk (example, max 10 points)
    const stateRiskAdjustment = {'OH': 8, 'KY': 7, 'TN': 5, 'IL': 3, 'CO': 2}; 
    // Default adjustment for new states not yet configured
    const stateAdj = stateRiskAdjustment[loan.state] || 1;
    score += stateAdj;
    factors.push({type:'state', value:`${loan.state} factor`, weight: stateAdj});

    // Payment history would be another major factor if data was available (e.g., missed payments)

    return {
        loanId: loan.id,
        score: Math.min(Math.max(score, 0), 100), // Ensure score is between 0 and 100
        factors: factors,
        daysOutstanding: daysOutstanding,
        currentPayoff: payoffInfo.totalPayoff
    };
}

/**
 * Updates the risk score overview section in the UI.
 * @param {object} riskScores - Aggregated risk score data.
 */
function updateRiskScoreOverview(riskScores) {
    const scoreEl = document.getElementById('overallRiskScore');
    if (scoreEl) {
        let scoreColorClass = 'text-gray-400';
        if (riskScores.overallScore < 30) scoreColorClass = 'text-green-600 dark:text-green-400';
        else if (riskScores.overallScore < 50) scoreColorClass = 'text-yellow-600 dark:text-yellow-400';
        else if (riskScores.overallScore < 70) scoreColorClass = 'text-orange-600 dark:text-orange-400';
        else scoreColorClass = 'text-red-600 dark:text-red-400';
        scoreEl.innerHTML = `<span class="${scoreColorClass}">${riskScores.overallScore}</span>`;
    }
    document.getElementById('lowRiskCount').textContent = riskScores.distribution.low;
    document.getElementById('mediumRiskCount').textContent = riskScores.distribution.medium;
    document.getElementById('highRiskCount').textContent = riskScores.distribution.high;
    document.getElementById('criticalRiskCount').textContent = riskScores.distribution.critical;
}

/**
 * Updates the display of top risk factors.
 * @param {object} aggregatedRiskFactors - Object containing aggregated risk factor data.
 */
function updateRiskFactorDisplays(aggregatedRiskFactors) {
    const ageFactorEl = document.getElementById('loanAgeRiskFactors');
    const paymentFactorEl = document.getElementById('paymentHistoryRiskFactors'); // Placeholder
    const geoFactorEl = document.getElementById('geographicRiskFactors');

    if (ageFactorEl && aggregatedRiskFactors.loanAge) {
        ageFactorEl.innerHTML = aggregatedRiskFactors.loanAge.map(f =>
            `<p class="text-sm"><span class="font-medium">${f.factor}:</span> ${f.count} loans impacted (Avg. Impact: ${(f.impact * 100).toFixed(0)}%)</p>`
        ).join('');
    }
    if (paymentFactorEl && aggregatedRiskFactors.paymentHistory) { // Placeholder
        paymentFactorEl.innerHTML = '<p class="text-sm text-gray-500">Payment history data not yet integrated.</p>';
    }
    if (geoFactorEl && aggregatedRiskFactors.geographic) {
         geoFactorEl.innerHTML = aggregatedRiskFactors.geographic.map(f =>
            `<p class="text-sm"><span class="font-medium">${f.factor}:</span> ${f.count} loans (Avg. Impact: ${(f.impact * 100).toFixed(0)}%)</p>`
        ).join('');
    }
}


/**
 * Generates and updates charts for the Portfolio Risk Scoring tab.
 * @param {object} riskScores - Aggregated risk score data.
 */
function generateRiskScoreCharts(riskScores) {
    const currentTheme = typeof getCurrentTheme === 'function' ? getCurrentTheme() : 'light';
    const chartTextColor = currentTheme === 'dark' ? '#cbd5e1' : '#6b7280';
    const baseChartOptions = { responsive: true, maintainAspectRatio: false, plugins: { legend: { labels: { color: chartTextColor, usePointStyle: true } } } };
    const pieDoughnutOptions = { ...baseChartOptions.plugins.legend, position: 'bottom' };


    // Risk Score Distribution Chart
    riskScoreDistributionChartInstance = createOptimizedChart('riskScoreDistributionChart', {
        type: 'doughnut',
        data: {
            labels: ['Low Risk (0-29)', 'Medium Risk (30-49)', 'High Risk (50-69)', 'Critical Risk (70-100)'],
            datasets: [{ data: [riskScores.distribution.low, riskScores.distribution.medium, riskScores.distribution.high, riskScores.distribution.critical], backgroundColor: ['#10b981', '#f59e0b', '#f97316', '#ef4444'] }]
        },
        options: {plugins: pieDoughnutOptions}
    });

    // Risk by Portfolio Segment (e.g., by State)
    const segmentLabels = Object.keys(riskScores.bySegment);
    const segmentData = segmentLabels.map(s => riskScores.bySegment[s].average);
    riskBySegmentChartInstance = createOptimizedChart('riskBySegmentChart', {
        type: 'bar',
        data: {
            labels: segmentLabels,
            datasets: [{
                label: 'Average Risk Score by State',
                data: segmentData,
                backgroundColor: segmentData.map(score => score < 30 ? '#10b981' : score < 50 ? '#f59e0b' : score < 70 ? '#f97316' : '#ef4444')
            }]
        },
        options: {...baseChartOptions, scales: {x: {...baseChartOptions.scales.x}, y: {...baseChartOptions.scales.y, max: 100, ticks: {callback: (val) => val}}}}
    });
}

/**
 * Generates risk mitigation recommendations based on scores.
 * @param {object} riskScores - Aggregated risk score data.
 */
function generateRiskMitigationRecommendations(riskScores) {
    const recommendationsEl = document.getElementById('riskMitigationRecommendations');
    if (!recommendationsEl) return;
    const recommendations = [];

    if (riskScores.overallScore > 70) recommendations.push('🔴 Overall portfolio risk is CRITICAL. Immediate, comprehensive review of high-risk segments and underwriting is required.');
    else if (riskScores.overallScore > 50) recommendations.push('🟠 Overall portfolio risk is HIGH. Focus on mitigating factors for high and critical risk loans.');
    else if (riskScores.overallScore > 30) recommendations.push('🟡 Overall portfolio risk is MEDIUM. Monitor medium-risk loans closely and address specific high-risk factors.');
    else recommendations.push('🟢 Overall portfolio risk is LOW. Continue current practices and monitor for changes.');

    if (riskScores.distribution.critical > (riskScores.individualScores.length * 0.1) && riskScores.individualScores.length > 0) { // If >10% are critical
        recommendations.push('• High number of critical risk loans. Prioritize these for intensive review and potential early intervention/collection strategies.');
    }
    // Add more specific recommendations based on riskFactors data if available and detailed.
    // Example: if (aggregatedRiskFactors.loanAge.find(f => f.factor === "Over 3 years" && f.count > 5)) { recommendations.push("• Significant number of very old loans contributing to risk. Consider targeted settlement offers."); }

    if(recommendations.length === 0) recommendations.push('No specific high-priority recommendations at this time. Monitor regularly.');

    recommendationsEl.innerHTML = recommendations.map(rec => `<p class="text-sm">${rec}</p>`).join('');
}


// Initialize this tab if/when it becomes active
document.addEventListener('DOMContentLoaded', () => {
    // calculateRiskScores(); // Call this when tab becomes active or data is ready
});
