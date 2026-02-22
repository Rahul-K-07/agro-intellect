export interface RiskInputs {
    rainfall: number;          // mm
    temperature: number;       // °C
    ndvi: number;             // 0–1
    humidity: number;          // %
    normalRainfall?: number;   // historical average mm
    normalTemp?: number;       // historical average °C
}

export type RiskLevel = "Low" | "Moderate" | "High";

export interface RiskResult {
    level: RiskLevel;
    score: number; // 0–100
    components: {
        rainfallRisk: number;
        temperatureRisk: number;
        ndviRisk: number;
    };
    recommendation: string;
    color: string;
}

export function calculateRisk(inputs: RiskInputs): RiskResult {
    const {
        rainfall,
        temperature,
        ndvi,
        normalRainfall = 1200,
        normalTemp = 27,
    } = inputs;

    // Rainfall deviation risk (0–40 points)
    const rainDev = Math.abs(rainfall - normalRainfall) / normalRainfall;
    const rainfallRisk = Math.min(40, rainDev * 60);

    // Temperature anomaly risk (0–35 points)
    const tempDev = Math.abs(temperature - normalTemp);
    const temperatureRisk = Math.min(35, tempDev * 5);

    // NDVI health risk (0–25 points) – low NDVI = high risk
    const ndviRisk = Math.min(25, (1 - ndvi) * 30);

    const score = Math.round(rainfallRisk + temperatureRisk + ndviRisk);

    let level: RiskLevel;
    let color: string;
    let recommendation: string;

    if (score <= 30) {
        level = "Low";
        color = "#22c55e";
        recommendation =
            "Favorable conditions. Standard crop management recommended.";
    } else if (score <= 65) {
        level = "Moderate";
        color = "#f59e0b";
        recommendation =
            "Some stress factors detected. Monitor crops and consider supplemental irrigation or drainage.";
    } else {
        level = "High";
        color = "#ef4444";
        recommendation =
            "High agricultural risk. Consider drought-resistant varieties, delay planting, or apply protective measures.";
    }

    return {
        level,
        score,
        components: {
            rainfallRisk: Math.round(rainfallRisk),
            temperatureRisk: Math.round(temperatureRisk),
            ndviRisk: Math.round(ndviRisk),
        },
        recommendation,
        color,
    };
}
