import { ActionItem, OnboardingAnswers, FootprintResult, FootprintCategory, RecommendationResult, SimulatorResult, ChallengeResult } from '../types';
import { ACTIONS_CATALOG } from '../data/actions';

// Base emissions in kg CO2 per month
export const COMMUTE_EMISSIONS = {
  walk_cycle: 0,
  public_transit: 35,
  personal_vehicle: 180,
  cab: 260,
};

export const DIET_EMISSIONS = {
  vegan: 55,
  vegetarian: 85,
  flexitarian: 145,
  meat_heavy: 270,
};

export const ELECTRICITY_EMISSIONS = {
  low: 60,
  medium: 130,
  high: 260,
};

export const AC_EMISSIONS = {
  none: 0,
  low: 25,
  medium: 75,
  high: 160,
};

export const DELIVERY_EMISSIONS = {
  rarely: 5,
  weekly: 18,
  multiple_times_weekly: 45,
  daily: 90,
};

export const TRAVEL_EMISSIONS = {
  rarely: 12,
  occasionally: 85,
  frequently: 260,
};

/** Maps a monthly total (kg CO2) to its grade, label and colour. */
export function getCarbonGrade(monthlyTotal: number) {
  const grade = (carbonGrade: string, carbonGradeLabel: string, carbonGradeColor: string) => ({
    carbonGrade,
    carbonGradeLabel,
    carbonGradeColor,
  });
  if (monthlyTotal <= 150) return grade('A+', 'Eco-Champion', '#00CC66');
  if (monthlyTotal <= 200) return grade('A', 'Low Footprint', '#00CC66');
  if (monthlyTotal <= 350) return grade('B', 'Eco-Conscious', '#FFD53D');
  if (monthlyTotal <= 500) return grade('C', 'Average Consumer', '#FFD53D');
  if (monthlyTotal <= 750) return grade('D', 'High Footprint', '#FF7E40');
  return grade('F', 'Carbon Intensive', '#FF5A60');
}

/**
 * Calculates the total monthly and annual carbon footprint based on the user's questionnaire answers.
 * Breaks down emissions by category (commute, diet, electricity, ac, delivery, travel) and evaluates
 * the corresponding carbon grades and persona classifications.
 * 
 * @param answers The validated onboarding answers containing lifestyle choices.
 * @returns FootprintResult containing total emissions, categories breakdown, equivalences, and tips.
 */
export function calculateFootprint(answers: OnboardingAnswers): FootprintResult {
  const commuteVal = COMMUTE_EMISSIONS[answers.commuteMode];
  const dietVal = DIET_EMISSIONS[answers.dietPattern];
  const electricityVal = ELECTRICITY_EMISSIONS[answers.electricityUsageProxy];
  const acVal = AC_EMISSIONS[answers.acUsageProxy];
  const deliveryVal = DELIVERY_EMISSIONS[answers.deliveryFrequency];
  const travelVal = TRAVEL_EMISSIONS[answers.travelFrequency];

  const monthlyTotal = commuteVal + dietVal + electricityVal + acVal + deliveryVal + travelVal;
  const annualTotal = monthlyTotal * 12;

  const categories: FootprintCategory[] = [
    {
      name: 'commute',
      label: 'Commute',
      value: commuteVal,
      percentage: Math.round((commuteVal / (monthlyTotal || 1)) * 100),
      description: getCommuteDesc(answers.commuteMode),
      estimationNote: 'Based on average fuel efficiency and transit occupancy metrics.',
    },
    {
      name: 'diet',
      label: 'Diet',
      value: dietVal,
      percentage: Math.round((dietVal / (monthlyTotal || 1)) * 100),
      description: getDietDesc(answers.dietPattern),
      estimationNote: 'Calculated using global lifecycle agricultural impact databases.',
    },
    {
      name: 'electricity',
      label: 'Home Electricity',
      value: electricityVal,
      percentage: Math.round((electricityVal / (monthlyTotal || 1)) * 100),
      description: getElectricityDesc(answers.electricityUsageProxy),
      estimationNote: 'Computed from local grid emission intensity standards.',
    },
    {
      name: 'ac',
      label: 'Air Conditioning',
      value: acVal,
      percentage: Math.round((acVal / (monthlyTotal || 1)) * 100),
      description: getACDesc(answers.acUsageProxy),
      estimationNote: 'Based on average energy consumption of standard 1.5-ton AC units.',
    },
    {
      name: 'delivery',
      label: 'Deliveries',
      value: deliveryVal,
      percentage: Math.round((deliveryVal / (monthlyTotal || 1)) * 100),
      description: getDeliveryDesc(answers.deliveryFrequency),
      estimationNote: 'Includes packaging manufacturing and short-mile courier logistics.',
    },
    {
      name: 'travel',
      label: 'Travel & Flights',
      value: travelVal,
      percentage: Math.round((travelVal / (monthlyTotal || 1)) * 100),
      description: getTravelDesc(answers.travelFrequency),
      estimationNote: 'Determined using standard aviation fuel burn factors per passenger km.',
    },
  ];

  // Find the category with maximum emissions
  let biggestDriver: FootprintCategory['name'] = 'commute';
  let maxVal = -1;
  categories.forEach((cat) => {
    if (cat.value > maxVal) {
      maxVal = cat.value;
      biggestDriver = cat.name;
    }
  });

  // Local fallback persona definitions
  const fallbacks = getFallbackPersona(answers);

  const { carbonGrade, carbonGradeLabel, carbonGradeColor } = getCarbonGrade(monthlyTotal);

  // Calculate individual category grades
  const categoryGrades = categories.map(cat => {
    let grade = 'B';
    let color = '#FFD53D';
    let description = '';

    if (cat.name === 'commute') {
      if (answers.commuteMode === 'walk_cycle') {
        grade = 'A+'; color = '#00CC66'; description = 'Zero tailpipe emissions from walking or cycling.';
      } else if (answers.commuteMode === 'public_transit') {
        grade = 'A'; color = '#00CC66'; description = 'Low emissions through shared transit efficiency.';
      } else if (answers.commuteMode === 'personal_vehicle') {
        grade = 'D'; color = '#FF7E40'; description = 'High fossil fuel burn from single occupant driving.';
      } else {
        grade = 'F'; color = '#FF5A60'; description = 'Very high emissions from ride-hailing services.';
      }
    } else if (cat.name === 'diet') {
      if (answers.dietPattern === 'vegan') {
        grade = 'A+'; color = '#00CC66'; description = 'Low-carbon plant diet with minimal land impact.';
      } else if (answers.dietPattern === 'vegetarian') {
        grade = 'A'; color = '#00CC66'; description = 'Meat-free diet keeps agricultural footprint low.';
      } else if (answers.dietPattern === 'flexitarian') {
        grade = 'B'; color = '#FFD53D'; description = 'Moderate footprint from occasional meat intake.';
      } else {
        grade = 'D-'; color = '#FF7E40'; description = 'High agricultural emissions from daily meat consumption.';
      }
    } else if (cat.name === 'electricity') {
      if (answers.electricityUsageProxy === 'low') {
        grade = 'A'; color = '#00CC66'; description = 'Low power consumption from energy-conscious choices.';
      } else if (answers.electricityUsageProxy === 'medium') {
        grade = 'C'; color = '#FFD53D'; description = 'Standard consumer electricity usage.';
      } else {
        grade = 'F'; color = '#FF5A60'; description = 'Heavy appliance load burns high grid energy.';
      }
    } else if (cat.name === 'ac') {
      if (answers.acUsageProxy === 'none') {
        grade = 'A+'; color = '#00CC66'; description = 'Zero AC emissions. Relying on natural ventilation.';
      } else if (answers.acUsageProxy === 'low') {
        grade = 'A'; color = '#00CC66'; description = 'Low AC usage, restricted to short cooling periods.';
      } else if (answers.acUsageProxy === 'medium') {
        grade = 'C'; color = '#FFD53D'; description = 'AC cooling usage draws moderate grid power.';
      } else {
        grade = 'F'; color = '#FF5A60'; description = 'Heavy cooling demand from near-continuous AC use.';
      }
    } else if (cat.name === 'delivery') {
      if (answers.deliveryFrequency === 'rarely') {
        grade = 'A+'; color = '#00CC66'; description = 'Minimal delivery logistics and packaging waste.';
      } else if (answers.deliveryFrequency === 'weekly') {
        grade = 'B'; color = '#FFD53D'; description = 'Minor emissions from weekly shopping packages.';
      } else if (answers.deliveryFrequency === 'multiple_times_weekly') {
        grade = 'D'; color = '#FF7E40'; description = 'Frequent courier trips and waste are stacking up.';
      } else {
        grade = 'F'; color = '#FF5A60'; description = 'Heavy delivery vehicle and sorting center footprint.';
      }
    } else if (cat.name === 'travel') {
      if (answers.travelFrequency === 'rarely') {
        grade = 'A+'; color = '#00CC66'; description = 'Very low travel footprint, choosing train or local travel.';
      } else if (answers.travelFrequency === 'occasionally') {
        grade = 'C'; color = '#FFD53D'; description = '1-3 flights annually create a visible carbon chunk.';
      } else {
        grade = 'F'; color = '#FF5A60'; description = 'Frequent flying dominates your overall carbon profile.';
      }
    }

    return {
      name: cat.name,
      label: cat.label,
      grade,
      color,
      description,
      value: cat.value
    };
  });

  // Calculate Equivalences
  const equivalences = [
    {
      icon: '🌲',
      value: Math.round(monthlyTotal / 1.83),
      label: 'Tree absorption',
      unit: 'trees / mo',
      color: '#E8F8F0' // soft green
    },
    {
      icon: '📱',
      value: Math.round(monthlyTotal / 0.006),
      label: 'Phone charges',
      unit: 'charges',
      color: '#FFFDF5' // soft yellow
    },
    {
      icon: '🚗',
      value: Math.round(monthlyTotal / 0.17),
      label: 'Petrol car driving',
      unit: 'km equivalent',
      color: '#FFF0F5' // soft pink/red
    }
  ];

  return {
    monthlyTotal: Math.round(monthlyTotal),
    annualTotal: Math.round(annualTotal),
    categories,
    biggestDriver,
    personaTitle: fallbacks.personaTitle,
    personaSummary: fallbacks.personaSummary,
    coachTip: fallbacks.coachTip,
    coachTips: fallbacks.coachTips,
    carbonGrade,
    carbonGradeLabel,
    carbonGradeColor,
    categoryGrades,
    equivalences
  };
}

/** What the action saves this user: never more than their emissions, less what the alternative still emits. */
function achievableSavings(action: ActionItem, footprint: FootprintResult): number {
  const emitted = footprint.categories.find((c) => c.name === action.category)?.value ?? 0;
  return Math.max(0, Math.min(action.baseCarbonSavings, emitted - (action.remainingEmissions ?? 0)));
}

/** Whether the action makes sense for this user, e.g. no "swap cabs" for someone who walks. */
export function isApplicable(action: ActionItem, answers: OnboardingAnswers): boolean {
  return Object.entries(action.requires ?? {}).every(([key, allowed]) =>
    (allowed as string[]).includes(answers[key as keyof OnboardingAnswers]),
  );
}

/**
 * Ranks the recommendation action items that apply to the user based on a custom Return-on-Investment (ROI) score.
 * ROI is computed dynamically considering carbon savings, money savings, effort level, cost, and relevance
 * to the user's highest footprint drivers.
 * 
 * @param answers The validated onboarding answers.
 * @param footprint The calculated footprint details.
 * @returns A sorted array of RecommendationResult items, ordered by relevance and ROI descending.
 */
export function rankActions(
  answers: OnboardingAnswers,
  footprint: FootprintResult
): RecommendationResult[] {
  // Find highest footprint driver and second highest
  const sortedCategories = [...footprint.categories].sort((a, b) => b.value - a.value);
  const primaryDriver = sortedCategories[0]?.name;
  const secondaryDriver = sortedCategories[1]?.name;

  const maxSavings = Math.max(...ACTIONS_CATALOG.map((action) => action.baseCarbonSavings));

  const ranked = ACTIONS_CATALOG.filter((action) => isApplicable(action, answers)).map((catalogAction) => {
    const action = { ...catalogAction, baseCarbonSavings: achievableSavings(catalogAction, footprint) };

    // 1. Carbon Savings Score (0-10)
    const carbonScore = (action.baseCarbonSavings / maxSavings) * 10;

    // 2. Effort Score (0-10) - We prefer low effort
    let effortScore = 3;
    if (action.effort === 'low') effortScore = 10;
    else if (action.effort === 'medium') effortScore = 6;

    // 3. Cost Score (0-10) - We prefer low cost to implement
    let costScore = 3;
    if (action.cost === 'low') costScore = 10;
    else if (action.cost === 'medium') costScore = 6;

    // 4. Lifestyle & Category Relevance Score (0-10)
    let relevanceScore = 4;
    let relevanceReason = 'This is a solid carbon reduction habit.';

    if (action.category === primaryDriver) {
      relevanceScore = 10;
      relevanceReason = `Directly targets your largest footprint category: ${primaryDriver}.`;
    } else if (action.category === secondaryDriver) {
      relevanceScore = 8;
      relevanceReason = `Addresses your second highest footprint category: ${secondaryDriver}.`;
    } else {
      const hasLifestyleTag = action.lifestyleTags.some(
        (tag) => tag === answers.role || tag === answers.livingStyle
      );
      if (hasLifestyleTag) {
        relevanceScore = 6;
        relevanceReason = `Highly relevant to your living style (${answers.livingStyle}) or role (${answers.role}).`;
      }
    }

    // ROI Formula: 45% Carbon Savings, 25% Effort, 20% Cost, 10% Relevance
    const rawRoi = (carbonScore * 0.45) + (effortScore * 0.25) + (costScore * 0.20) + (relevanceScore * 0.10);
    
    // Scale by action confidence and multiply by 10 to get a clean score out of 100
    const roiScore = Math.round(rawRoi * action.confidence * 10);

    return {
      ...action,
      roiScore,
      relevanceReason,
    };
  });

  // Sort by ROI score descending
  return ranked.sort((a, b) => b.roiScore - a.roiScore);
}

/**
 * Simulates real-time carbon and financial savings based on the user's selected eco-friendly actions.
 * Combined savings within a category are capped at the user's emissions for that category.
 * 
 * @param footprint The user's baseline footprint details.
 * @param activeActionIds Array of selected action item IDs to simulate.
 * @returns SimulatorResult containing the new footprint and cumulative reductions.
 */
export function simulateHabits(
  footprint: FootprintResult,
  activeActionIds: string[]
): SimulatorResult {
  const byCategory = new Map<string, { carbon: number; money: number }>();

  new Set(activeActionIds).forEach((id) => {
    const action = ACTIONS_CATALOG.find((a) => a.id === id);
    if (!action) return;
    const total = byCategory.get(action.category) ?? { carbon: 0, money: 0 };
    total.carbon += achievableSavings(action, footprint);
    total.money += action.baseMoneySavings;
    byCategory.set(action.category, total);
  });

  // Combined savings in a category cannot exceed what it emits; money is scaled to match
  let monthlyReduction = 0;
  let moneySaved = 0;
  byCategory.forEach(({ carbon, money }, name) => {
    if (carbon === 0) return;
    const emitted = footprint.categories.find((c) => c.name === name)?.value ?? 0;
    const counted = Math.min(carbon, emitted);
    monthlyReduction += counted;
    moneySaved += money * (counted / carbon);
  });

  const originalFootprint = footprint.monthlyTotal;
  const newFootprint = Math.max(0, originalFootprint - monthlyReduction);

  return {
    originalFootprint,
    newFootprint: Math.round(newFootprint),
    monthlyReduction: Math.round(monthlyReduction),
    annualReduction: Math.round(monthlyReduction * 12),
    moneySaved: Math.round(moneySaved),
  };
}

/**
 * Generates a 4-week gamified climate roadmap challenge tailored to the user's persona.
 * Selected milestones are populated using the user's top-ranked actions.
 * 
 * @param answers The validated onboarding answers.
 * @param topActions The array of ranked recommendations.
 * @returns ChallengeResult containing challenge details, 4 weekly milestones, and badge criteria.
 */
export function generateChallenge(answers: OnboardingAnswers, topActions: RecommendationResult[]): ChallengeResult {
  const selectedActions = topActions.slice(0, 4);

  const milestones = selectedActions.map((action, idx) => ({
    week: idx + 1,
    title: `Week ${idx + 1}: ${action.title}`,
    description: `Commit to doing: "${action.description}". Saves approx ${action.baseCarbonSavings} kg CO2 this month!`,
    completed: false,
  }));

  return {
    title: 'Your Personalised 30-Day Climbit Sprint',
    description: 'A structured roadmap designed to lower your carbon footprint with minimal disruption to your daily life.',
    milestones,
    badge: 'Eco-Runner',
  };
}

// Helpers for explanations
function getCommuteDesc(val: OnboardingAnswers['commuteMode']): string {
  switch (val) {
    case 'walk_cycle':
      return 'Zero-tailpipe transit. You have a very low transport footprint.';
    case 'public_transit':
      return 'Shared public transit. Highly efficient compared to private driving.';
    case 'personal_vehicle':
      return 'Daily personal driving. High fuel burn leads to substantial carbon emissions.';
    case 'cab':
      return 'Regular ride-hailing. Higher emissions due to single occupancy and driver transit times.';
  }
}

function getDietDesc(val: OnboardingAnswers['dietPattern']): string {
  switch (val) {
    case 'vegan':
      return 'Plant-based diet. Low agricultural emissions and low land-use impact.';
    case 'vegetarian':
      return 'Meat-free diet. Moderate emissions from dairy farming and processing.';
    case 'flexitarian':
      return 'Occasional meat consumption. Slightly elevated emissions due to red meat poultry products.';
    case 'meat_heavy':
      return 'Daily meat consumption. Highest agricultural impact due to intensive livestock rearing.';
  }
}

function getElectricityDesc(val: OnboardingAnswers['electricityUsageProxy']): string {
  switch (val) {
    case 'low':
      return 'Energy-conscious household. You likely use LED lights and turn off standby devices.';
    case 'medium':
      return 'Typical electricity profile. Standard appliance usage and power consumption.';
    case 'high':
      return 'High-consuming household. Likely multiple large devices, active geysers, or larger layouts.';
  }
}

function getACDesc(val: OnboardingAnswers['acUsageProxy']): string {
  switch (val) {
    case 'none':
      return 'No AC usage. You rely entirely on ceiling fans or natural ventilation.';
    case 'low':
      return 'Restrained AC use (1–2 hours daily). Minimal seasonal cooling load.';
    case 'medium':
      return 'Moderate AC use (3–6 hours daily). Regular cooling requirements.';
    case 'high':
      return 'Continuous AC use (6+ hours daily). Significant cooling-grid demand.';
  }
}

function getDeliveryDesc(val: OnboardingAnswers['deliveryFrequency']): string {
  switch (val) {
    case 'rarely':
      return 'Home cooking or dining in. Almost no delivery logistics footprint.';
    case 'weekly':
      return 'Occasional ordering. Minor carbon contribution from delivery vehicles.';
    case 'multiple_times_weekly':
      return 'Regular deliveries. Couriers and food packaging footprint are starting to stack up.';
    case 'daily':
      return 'High-frequency ordering. Packaging waste and delivery transit drive up logistics emissions.';
  }
}

function getTravelDesc(val: OnboardingAnswers['travelFrequency']): string {
  switch (val) {
    case 'rarely':
      return 'Trains or local transit. Extremely low aviation emissions.';
    case 'occasionally':
      return '1–3 flights annually. Air travel represents a visible chunk of your footprint.';
    case 'frequently':
      return 'Frequent flying. High altitude emissions dominate your profile.';
  }
}

// Fallback Persona Generator
function getFallbackPersona(answers: OnboardingAnswers) {
  let personaTitle = 'Balanced Trailblazer';
  let personaSummary = 'You maintain a balanced carbon footprint with moderate emissions across categories. Small tweaks will have a large cumulative effect.';
  let coachTips = [
    answers.dietPattern === 'flexitarian' || answers.dietPattern === 'meat_heavy'
      ? 'Select one high-impact habit (like switching 2 meals to plant-based) to start your sprint.'
      : 'Plan your weekly groceries so less food goes to waste.',
    'Unplug vampire appliances (chargers, consoles) when they are not actively in use.',
    answers.commuteMode === 'walk_cycle'
      ? 'Keep walking and cycling, and bundle online orders to cut delivery trips.'
      : 'Consider walking or biking for all local trips under 2 kilometers.'
  ];

  // 1. Eco-Guardian Combo
  if (
    answers.commuteMode === 'walk_cycle' &&
    (answers.dietPattern === 'vegan' || answers.dietPattern === 'vegetarian') &&
    answers.travelFrequency === 'rarely' &&
    answers.acUsageProxy === 'none'
  ) {
    personaTitle = 'The Green Guardian';
    personaSummary = 'Your daily choices lead to an exceptionally low carbon footprint. You represent the gold standard of sustainable living.';
    coachTips = [
      'Advocate for organic composting and local solar cooperatives in your neighborhood.',
      'Share your low-impact recipes and transit methods to inspire peers and family.',
      'Participate in tree planting or native vegetation restoration programs nearby.'
    ];
  }
  // 2. Grounded Flyer Combo
  else if (
    answers.travelFrequency === 'frequently' &&
    (answers.commuteMode === 'walk_cycle' || answers.commuteMode === 'public_transit') &&
    answers.dietPattern !== 'meat_heavy'
  ) {
    personaTitle = 'The Grounded Flyer';
    personaSummary = 'While you maintain highly eco-conscious daily routines on the ground, high-frequency aviation dominates your footprint.';
    coachTips = [
      'Swap short-haul regional flights with high-speed passenger rail alternatives.',
      'Group business meetings or travel itineraries to reduce the total number of round trips.',
      'Support verified carbon removal or direct-air-capture programs for unavoidable flights.'
    ];
  }
  // 3. The Jet-Set Explorer Combo (Frequent travel + vehicle/cab commute)
  else if (
    answers.travelFrequency === 'frequently' &&
    (answers.commuteMode === 'cab' || answers.commuteMode === 'personal_vehicle')
  ) {
    personaTitle = 'The Jet-Set Explorer';
    personaSummary = 'Frequent flights make aviation the dominant component of your carbon footprint. High-altitude emissions compound very quickly.';
    coachTips = [
      'Try replacing one domestic flight per year with a high-speed train, or bundle travel plans to avoid unnecessary flights.',
      'Transition to a hybrid/electric vehicle or utilize public transit for daily commutes.',
      answers.acUsageProxy === 'none'
        ? 'Switch off appliances at the wall before you leave for a trip.'
        : 'Install a programmable thermostat to optimize AC temperature when you are away.'
    ];
  }
  // 4. Power-Hungry Telecommuter Combo
  else if (
    (answers.role === 'professional' || answers.role === 'other') &&
    answers.commuteMode === 'walk_cycle' &&
    (answers.electricityUsageProxy === 'high' || answers.acUsageProxy === 'high')
  ) {
    personaTitle = 'The Power-Hungry Telecommuter';
    personaSummary = 'By working or staying at home, you save transportation emissions, but heavy appliance loads and cooling drive up home grid demand.';
    coachTips = [
      'Use smart power strips to completely cut standby power from home office gear.',
      answers.acUsageProxy === 'none'
        ? 'Run washing machines and dishwashers only with full loads.'
        : 'Set your air conditioner to 24°C instead of 18°C and use ceiling fans to circulate air.',
      'Inquire about energy audits to check wall insulation and draft seals around doors.'
    ];
  }
  // 5. Cafeteria Carnivore Combo
  else if (
    answers.role === 'student' &&
    answers.dietPattern === 'meat_heavy' &&
    (answers.livingStyle === 'hostel' || answers.livingStyle === 'independent')
  ) {
    personaTitle = 'The Cafeteria Carnivore';
    personaSummary = 'As a student living in shared quarters, your lifestyle is naturally low-consumption, but daily meat-heavy meals drive up your footprint.';
    coachTips = [
      'Advocate for and participate in "Meatless Mondays" in campus dining halls.',
      'Incorporate plant-based proteins like lentils, chickpeas, and tofu into your self-cooked meals.',
      'Reduce food waste by plating only what you know you will finish at the cafeteria.'
    ];
  }
  // 6. Convenience Enthusiast Combo
  else if (
    (answers.deliveryFrequency === 'daily' || answers.deliveryFrequency === 'multiple_times_weekly') &&
    (answers.commuteMode === 'cab' || answers.commuteMode === 'personal_vehicle')
  ) {
    personaTitle = 'The Convenience Enthusiast';
    personaSummary = 'Frequent online shopping package deliveries, food orders, and ride-hailing services create substantial logistics emissions.';
    coachTips = [
      'Consolidate e-commerce orders to single ship dates to decrease packaging and delivery runs.',
      'Walk or cycle to pick up local takeout orders directly instead of using delivery apps.',
      'Choose group ride-share options or public transit for non-urgent commutes.'
    ];
  }
  // 7. Suburban Cruiser Combo
  else if (
    answers.livingStyle === 'family_home' &&
    answers.commuteMode === 'personal_vehicle' &&
    answers.dietPattern === 'meat_heavy'
  ) {
    personaTitle = 'The Suburban Cruiser';
    personaSummary = 'Daily private vehicle commutes combined with standard household operations make transport and food your chief footprint drivers.';
    coachTips = [
      'Carpool with colleagues or neighbors to split the carbon load of daily driving.',
      'Swap private driving for public transit or commuter rails on at least two weekdays.',
      'Ensure car tires are fully inflated to improve fuel economy by up to 3%.'
    ];
  }
  // 8. High-Energy Resident Combo
  else if (
    answers.livingStyle === 'independent' &&
    answers.electricityUsageProxy === 'high' &&
    answers.acUsageProxy === 'high'
  ) {
    personaTitle = 'The High-Energy Resident';
    personaSummary = 'Your footprint is heavily driven by home utility usage. Multiple high-load appliances and intensive cooling consume high grid energy.';
    coachTips = [
      'Wash laundry loads in cold water and air-dry them instead of using a heated dryer.',
      'Upgrade to energy-star rated appliances and LED lighting throughout your home.',
      'Switch off and unplug geysers and space heaters when they are not in use.'
    ];
  }
  // 9. Mindful Scholar Combo
  else if (
    answers.role === 'student' &&
    (answers.dietPattern === 'vegan' || answers.dietPattern === 'vegetarian') &&
    (answers.commuteMode === 'walk_cycle' || answers.commuteMode === 'public_transit')
  ) {
    personaTitle = 'The Mindful Scholar';
    personaSummary = 'Your eco-conscious choices combined with low student living consumption give you an exceptionally low emission score.';
    coachTips = [
      'Help organize climate advocacy or recycling programs in your school or dorm.',
      'Buy secondhand textbooks, clothes, and furniture to reduce manufacturing footprint.',
      'Continue walking or taking transit to keep your daily travel footprint near zero.'
    ];
  }
  // 10. Climate-Control Curator Combo
  else if (
    answers.acUsageProxy === 'high' &&
    answers.electricityUsageProxy === 'high'
  ) {
    personaTitle = 'The Climate-Control Curator';
    personaSummary = 'Running your air conditioner for over 6 hours a day uses substantial grid power, making cooling your primary footprint contributor.';
    coachTips = [
      'Set a timer on your AC to turn it off at 4 AM when it is cooler outside.',
      'Keep windows shaded during peak sunshine hours to reduce passive heat buildup.',
      'Clean or replace your AC unit filters monthly to maintain peak energy efficiency.'
    ];
  }
  // 11. Delivery Curator Combo
  else if (
    answers.deliveryFrequency === 'daily' ||
    answers.deliveryFrequency === 'multiple_times_weekly'
  ) {
    personaTitle = 'The Convenience Curator';
    personaSummary = 'Frequent ordering of food and packages leads to high logistical and cardboard packaging waste emissions.';
    coachTips = [
      'Bundle your online package orders to standard delivery, avoiding express air shipping.',
      'Prepare lunch on Sundays to bypass weekly courier runs for office meals.',
      'Recycle all cardboard delivery boxes and request minimal packaging options at checkout.'
    ];
  }

  return {
    personaTitle,
    personaSummary,
    coachTip: coachTips[0],
    coachTips
  };
}
