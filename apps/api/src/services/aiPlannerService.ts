import type { BudgetAllocation, ItineraryDayDTO, TripPlannerInput } from '@yatra-mitra/shared';
import { rupeesToPaise } from '@yatra-mitra/shared';
import { env } from '../config/env.js';
import { logger } from '../config/logger.js';
import { Destination, type IDestination } from '../models/index.js';

export interface GeneratedTripPlan {
  title: string;
  destination: string;
  budgetAllocation: BudgetAllocation;
  feasibility: {
    isRealistic: boolean;
    status: 'comfortable' | 'tight' | 'unrealistic';
    minimumRecommendedPaise: number;
    message: string;
    alternatives: { name: string; reason: string; estimatedTotalPaise: number }[];
  };
  transportSuggestions: string[];
  accommodationSuggestions: string[];
  foodSuggestions: string[];
  seasonalNote: string;
  days: ItineraryDayDTO[];
  providerUsed: 'fallback' | 'gemini' | 'openai';
}

const MONTH_NAMES = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

const FOOD_TIPS: Record<string, string[]> = {
  pure_vegetarian: [
    'Look for regional pure-vegetarian thali houses and Satvik bhojanalayas near main temples and city centres.',
    'Confirm separate vegetarian kitchens at hotel restaurants before pre-paying breakfast.',
  ],
  jain: [
    'Carry dry Jain-friendly travel snacks for transit legs and call ahead to request no-onion/no-garlic meals.',
    'Prioritize Gujarati/Rajasthani pure-veg thali restaurants which commonly offer dedicated Jain menus.',
  ],
  vegan: [
    'South Indian staples (idli, plain dosa, appam with stew) and fresh coastal fruit bowls are widely plant-based.',
    'Request coconut or black coffee/tea options at cafes and homestays.',
  ],
  vegetarian: [
    'Mix clean local vegetarian thalis for lunch with street snacks from busy, well-rated stalls.',
  ],
  non_vegetarian: [
    'Sample regional specialities at well-reviewed family kitchens — avoid raw/uncooked seafood during transit days.',
  ],
  no_preference: [
    'Split meals between iconic regional eateries and quick local cafes near sightseeing zones to save transit time.',
  ],
};

function getTransportMultiplier(pref: string): number {
  switch (pref) {
    case 'flight':
      return 1.35;
    case 'car':
      return 1.15;
    case 'bike':
      return 0.85;
    case 'train':
      return 0.9;
    case 'bus':
    default:
      return 0.8;
  }
}

function getStyleAccommodationFactor(style: string, accomm: string): number {
  let factor = 1;
  if (accomm === 'hostel') factor = 0.55;
  else if (accomm === 'budget_hotel') factor = 0.85;
  else if (accomm === 'homestay') factor = 0.9;
  else if (accomm === 'boutique') factor = 1.25;
  else if (accomm === 'resort') factor = 1.6;
  else if (accomm === 'luxury_hotel') factor = 2.4;

  if (style === 'luxury') factor = Math.max(factor, 2.0);
  if (style === 'backpacking') factor = Math.min(factor, 0.7);
  return factor;
}

function calculateBudgetBreakdown(
  totalBudgetPaise: number,
  transportPref: string,
  style: string
): BudgetAllocation {
  // Weights mirror realistic Indian travel spending proportions
  const weights =
    style === 'luxury'
      ? { transport: 0.22, accomm: 0.34, food: 0.14, activities: 0.12, local: 0.06, emergency: 0.12 }
      : style === 'backpacking' || style === 'budget'
        ? { transport: 0.24, accomm: 0.25, food: 0.16, activities: 0.12, local: 0.1, emergency: 0.13 }
        : transportPref === 'flight'
          ? { transport: 0.3, accomm: 0.26, food: 0.13, activities: 0.11, local: 0.08, emergency: 0.12 }
          : { transport: 0.2, accomm: 0.28, food: 0.15, activities: 0.14, local: 0.09, emergency: 0.14 };

  const transportPaise = Math.round(totalBudgetPaise * weights.transport);
  const accommodationPaise = Math.round(totalBudgetPaise * weights.accomm);
  const foodPaise = Math.round(totalBudgetPaise * weights.food);
  const activitiesPaise = Math.round(totalBudgetPaise * weights.activities);
  const localTransportPaise = Math.round(totalBudgetPaise * weights.local);
  const emergencyBufferPaise = Math.max(
    0,
    totalBudgetPaise - (transportPaise + accommodationPaise + foodPaise + activitiesPaise + localTransportPaise)
  );

  return {
    transportPaise,
    accommodationPaise,
    foodPaise,
    activitiesPaise,
    localTransportPaise,
    emergencyBufferPaise,
    totalEstimatedPaise: totalBudgetPaise,
  };
}

function buildRuleBasedPlan(
  input: TripPlannerInput,
  matchedDest: IDestination | null,
  allDestinations: IDestination[]
): GeneratedTripPlan {
  const destName = matchedDest?.name ?? (input.destination || 'Jaipur');
  const totalBudgetPaise = rupeesToPaise(input.totalBudgetRupees);

  // Compute realistic floor cost based on destination daily cost, travellers, rooms, and transport
  const baseDailyPerPerson = matchedDest?.averageDailyCostPaise ?? rupeesToPaise(2600);
  const accommFactor = getStyleAccommodationFactor(input.travelStyle, input.accommodationPreference);
  const transportFactor = getTransportMultiplier(input.transportPreference);
  const roomsNeeded = Math.max(1, Math.ceil(input.travellers / 2));

  const perPersonRoundTripPaise = Math.round(
    (input.scope === 'international' ? rupeesToPaise(28000) : rupeesToPaise(3200)) * transportFactor
  );
  const stayPerNightRoomPaise = Math.round(baseDailyPerPerson * 0.55 * accommFactor);
  const dailyFoodAndLocalPerPersonPaise = Math.round(baseDailyPerPerson * 0.45);
  const nights = Math.max(1, input.days - 1);

  const minimumRecommendedPaise = Math.round(
    (perPersonRoundTripPaise * input.travellers +
      stayPerNightRoomPaise * roomsNeeded * nights +
      dailyFoodAndLocalPerPersonPaise * input.travellers * input.days) *
      1.12 // 12% emergency buffer
  );

  const ratio = totalBudgetPaise / Math.max(1, minimumRecommendedPaise);
  const status: 'comfortable' | 'tight' | 'unrealistic' =
    ratio >= 1.05 ? 'comfortable' : ratio >= 0.78 ? 'tight' : 'unrealistic';
  const isRealistic = status !== 'unrealistic';

  const alternatives = allDestinations
    .filter((d) => d.name.toLowerCase() !== destName.toLowerCase())
    .map((d) => {
      const est = Math.round(
        (rupeesToPaise(2600) * input.travellers +
          d.averageDailyCostPaise * 0.5 * roomsNeeded * nights +
          d.averageDailyCostPaise * 0.45 * input.travellers * input.days) *
          1.1
      );
      return {
        name: `${d.name}, ${d.state}`,
        reason: `${d.vibes.slice(0, 2).join(' & ')} escape · Best: ${d.bestTimeToVisit}`,
        estimatedTotalPaise: est,
      };
    })
    .sort((a, b) => a.estimatedTotalPaise - b.estimatedTotalPaise)
    .slice(0, 3);

  const budgetAllocation = calculateBudgetBreakdown(totalBudgetPaise, input.transportPreference, input.travelStyle);

  const startMonth = (() => {
    const d = new Date(input.startDate);
    return Number.isNaN(d.getTime()) ? new Date().getMonth() + 1 : d.getMonth() + 1;
  })();

  const isPeakMonth = matchedDest?.bestMonths?.includes(startMonth) ?? true;
  const seasonalNote = matchedDest
    ? isPeakMonth
      ? `${MONTH_NAMES[startMonth - 1]} falls in a great travel window for ${destName} (${matchedDest.bestTimeToVisit}). Book stays early for fair rates.`
      : `${MONTH_NAMES[startMonth - 1]} is outside ${destName}’s prime season (${matchedDest.bestTimeToVisit}). Expect weather shifts and verify road/ferry conditions before departure.`
    : `Verify seasonal weather and local festival dates around ${MONTH_NAMES[startMonth - 1]} before finalizing bookings.`;

  const highlights = matchedDest?.highlights?.length
    ? matchedDest.highlights
    : [
        `${destName} Old Town Heritage Walk`,
        'Regional Market & Artisan Quarter',
        'Panoramic Sunset Viewpoint',
        'Local Cultural Experience',
        'Scenic Nature Trail',
        'Museum & Craft Gallery',
      ];

  const localFoods = matchedDest?.localFoods?.length
    ? matchedDest.localFoods
    : ['Regional thali platter', 'Traditional breakfast specialities', 'Evening chai & local snacks'];

  const perDaySpend = Math.round((budgetAllocation.foodPaise + budgetAllocation.activitiesPaise + budgetAllocation.localTransportPaise) / input.days);

  const days: ItineraryDayDTO[] = [];
  for (let i = 1; i <= input.days; i++) {
    const isFirst = i === 1;
    const isLast = i === input.days;
    const h1 = highlights[(i - 1) % highlights.length];
    const h2 = highlights[i % highlights.length];
    const foodPick = localFoods[(i - 1) % localFoods.length];

    if (isFirst) {
      days.push({
        dayNumber: i,
        title: `Arrival in ${destName} & Easy Neighbourhood Exploration`,
        summary: `Transit from ${input.startingCity}, settle in smoothly, and avoid over-scheduling day 1.`,
        morning: `Depart ${input.startingCity} via ${input.transportPreference}. Keep tickets, ID proofs, and offline maps ready.`,
        afternoon: `Check in to your ${input.accommodationPreference.replace('_', ' ')}, freshen up, and have a relaxed lunch nearby (${foodPick}).`,
        evening: `Gentle sunset stroll around ${h1} followed by an early dinner suited to ${input.foodPreference.replace('_', ' ')} preferences.`,
        stayNote: `Stay near central ${destName} to reduce transit hops across the next ${Math.max(1, input.days - 1)} days.`,
        foodNote: `${foodPick} (keep hydration steady after transit).`,
        travelTip: 'Pre-book pickup transfer or use metered local cabs/autos from official stands.',
        estimatedCostPaise: Math.round(perDaySpend * 0.85),
        area: `Central ${destName}`,
      });
    } else if (isLast) {
      days.push({
        dayNumber: i,
        title: `Slow Morning, Local Souvenirs & Return to ${input.startingCity}`,
        summary: 'Cluster final stops near your departure terminal with a generous buffer before boarding.',
        morning: `Unhurried breakfast and a last visit to ${h2} or local craft bazaar near your stay.`,
        afternoon: `Check out (keep luggage at reception if departure is late). Pick up compact regional souvenirs.`,
        evening: `Head to station/airport at least 90 minutes prior to your return ${input.transportPreference} to ${input.startingCity}.`,
        stayNote: 'Checkout Day — request late checkout or cloakroom storage in advance.',
        foodNote: 'Choose a light, familiar meal before the return leg.',
        travelTip: 'Set aside unused emergency buffer only at the end of the journey.',
        estimatedCostPaise: Math.round(perDaySpend * 0.75),
        area: `Departure Zone, ${destName}`,
      });
    } else {
      days.push({
        dayNumber: i,
        title: `${h1} & ${h2} Discovery Loop`,
        summary: `Geographically clustered full day minimizing backtracking inside ${destName}.`,
        morning: `Start early (around 8:00 AM) at ${h1} to beat crowds and midday heat.`,
        afternoon: `Lunch break featuring ${foodPick}, then explore ${h2} at an unhurried pace${input.activitiesPreference[0] ? ` with focus on ${input.activitiesPreference[0]}` : ''}.`,
        evening: `Golden-hour viewpoint, local tea break, and relaxed dinner matching your ${input.travelStyle} pace.`,
        stayNote: `Same ${input.accommodationPreference.replace('_', ' ')} base — zero unnecessary hotel hopping.`,
        foodNote: `${foodPick}; filtered drinking water recommended.`,
        travelTip: 'Group nearby sights on a single half-day cab/auto loop to cut local transport cost by ~25%.',
        estimatedCostPaise: perDaySpend,
        area: i % 2 === 0 ? `Scenic Corridor, ${destName}` : `Heritage & Lakefront Zone, ${destName}`,
      });
    }
  }

  const message =
    status === 'comfortable'
      ? `Your ₹${input.totalBudgetRupees.toLocaleString('en-IN')} budget comfortably covers a ${input.days}-day ${input.travelStyle} trip to ${destName} for ${input.travellers} traveller(s), including a 12–14% safety buffer.`
      : status === 'tight'
        ? `Your ₹${input.totalBudgetRupees.toLocaleString('en-IN')} budget is workable but tight. Consider ${input.transportPreference === 'flight' ? 'train/bus instead of flights' : 'homestays or off-peak weekdays'} to keep your emergency buffer intact.`
        : `Heads up: ₹${input.totalBudgetRupees.toLocaleString('en-IN')} is below the realistic estimate (~₹${Math.round(minimumRecommendedPaise / 100).toLocaleString('en-IN')}) for ${input.days} days & ${input.travellers} traveller(s) to ${destName}. Consider shortening the trip, switching to budget stays/train, or exploring one of the lower-cost alternatives below.`;

  return {
    title: `${input.days}-Day ${input.travelStyle.charAt(0).toUpperCase() + input.travelStyle.slice(1)} ${destName} Plan`,
    destination: destName,
    budgetAllocation,
    feasibility: {
      isRealistic,
      status,
      minimumRecommendedPaise,
      message,
      alternatives,
    },
    transportSuggestions: [
      `Primary leg (${input.startingCity} ↔ ${destName}): ${input.transportPreference.toUpperCase()} — book 2–4 weeks ahead for steady fares.`,
      matchedDest?.nearestAirport ? `Nearest airport: ${matchedDest.nearestAirport}` : 'Verify closest airport/hub before booking transfers.',
      matchedDest?.nearestStation ? `Nearest rail hub: ${matchedDest.nearestStation}` : 'Check overnight train options to save one night of hotel cost.',
    ],
    accommodationSuggestions: [
      `Target ${input.accommodationPreference.replace('_', ' ')} properties near central transit corridors (~₹${Math.round(budgetAllocation.accommodationPaise / 100 / Math.max(1, nights * roomsNeeded)).toLocaleString('en-IN')}/room/night).`,
      `Reserve ${roomsNeeded} room(s) for ${input.travellers} traveller(s) with flexible cancellation.`,
    ],
    foodSuggestions: FOOD_TIPS[input.foodPreference] ?? FOOD_TIPS.no_preference,
    seasonalNote,
    days,
    providerUsed: 'fallback',
  };
}

export async function generateSmartTripPlan(input: TripPlannerInput): Promise<GeneratedTripPlan> {
  const allDestinations = await Destination.find({ isActive: true, deletedAt: { $exists: false } }).lean();

  const targetLower = (input.destination ?? '').trim().toLowerCase();
  let matched = allDestinations.find(
    (d) =>
      targetLower &&
      (d.name.toLowerCase().includes(targetLower) ||
        d.slug.toLowerCase().includes(targetLower) ||
        d.state.toLowerCase().includes(targetLower))
  ) ?? null;

  if (!matched && !targetLower) {
    // Pick best destination matching budget & region
    const regionLower = (input.preferredRegion ?? '').toLowerCase();
    const candidates = regionLower
      ? allDestinations.filter((d) => d.region.toLowerCase().includes(regionLower) || d.state.toLowerCase().includes(regionLower))
      : allDestinations;
    const pool = candidates.length > 0 ? candidates : allDestinations;
    matched = pool.sort((a, b) => a.averageDailyCostPaise - b.averageDailyCostPaise)[0] ?? null;
  }

  const rulePlan = buildRuleBasedPlan(input, matched as unknown as IDestination | null, allDestinations as unknown as IDestination[]);

  // Optional external LLM enrichment (only when explicitly configured with real key)
  if (env.AI_PROVIDER === 'gemini' && env.GEMINI_API_KEY) {
    try {
      const prompt = `You are Yatra Mitra's practical India travel planner. Enhance this trip plan JSON concisely with realistic local tips (no fabricated live prices or weather claims). Input: ${JSON.stringify({
        startingCity: input.startingCity,
        destination: rulePlan.destination,
        days: input.days,
        travellers: input.travellers,
        budgetINR: input.totalBudgetRupees,
        style: input.travelStyle,
        food: input.foodPreference,
      })}. Return ONLY strict JSON with keys: seasonalNote (string), transportSuggestions (string[3]), foodSuggestions (string[2]).`;

      const resp = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${env.GEMINI_MODEL}:generateContent?key=${encodeURIComponent(env.GEMINI_API_KEY)}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ contents: [{ parts: [{ text: prompt }] }] }),
        }
      );
      if (resp.ok) {
        const json = (await resp.json()) as {
          candidates?: { content?: { parts?: { text?: string }[] } }[];
        };
        const raw = json.candidates?.[0]?.content?.parts?.[0]?.text ?? '';
        const cleaned = raw.replace(/```json|```/g, '').trim();
        const extra = JSON.parse(cleaned) as Partial<{
          seasonalNote: string;
          transportSuggestions: string[];
          foodSuggestions: string[];
        }>;
        return {
          ...rulePlan,
          seasonalNote: extra.seasonalNote || rulePlan.seasonalNote,
          transportSuggestions: Array.isArray(extra.transportSuggestions) && extra.transportSuggestions.length > 0
            ? extra.transportSuggestions.slice(0, 4)
            : rulePlan.transportSuggestions,
          foodSuggestions: Array.isArray(extra.foodSuggestions) && extra.foodSuggestions.length > 0
            ? extra.foodSuggestions.slice(0, 3)
            : rulePlan.foodSuggestions,
          providerUsed: 'gemini',
        };
      }
    } catch (err) {
      logger.warn({ err }, 'Gemini trip planner enhancement failed; using rule-based planner.');
    }
  }

  return rulePlan;
}
