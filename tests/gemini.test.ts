import { describe, it, expect, vi, beforeEach } from 'vitest';
import { 
  generateProfileSummary, 
  generateRecommendationExplanation, 
  generateObjectionHandler, 
  generateShareCaption, 
  generateWeeklyReflection 
} from '../lib/gemini';
import { OnboardingAnswers, FootprintResult, RecommendationResult } from '../types';

const mockGenerateContent = vi.hoisted(() => vi.fn());
vi.mock('@google/genai', () => ({
  GoogleGenAI: class {
    models = { generateContent: mockGenerateContent };
  },
}));

describe('gemini API utilities', () => {
  const baseAnswers: OnboardingAnswers = {
    role: 'professional',
    livingStyle: 'independent',
    commuteMode: 'public_transit',
    dietPattern: 'vegetarian',
    deliveryFrequency: 'rarely',
    travelFrequency: 'rarely',
    acUsageProxy: 'none',
    electricityUsageProxy: 'low'
  };

  const baseFootprint: FootprintResult = {
    monthlyTotal: 150,
    annualTotal: 1800,
    categories: [
      { name: 'diet', label: 'Diet', value: 50, percentage: 33, description: '', estimationNote: '' },
      { name: 'electricity', label: 'Electricity', value: 30, percentage: 20, description: '', estimationNote: '' }
    ],
    biggestDriver: 'diet',
    personaTitle: 'Veggie Saver',
    personaSummary: 'Great job!',
    coachTip: 'Keep it up',
    coachTips: ['Keep it up'],
    carbonGrade: 'A',
    carbonGradeLabel: 'Low',
    carbonGradeColor: 'green',
    equivalences: [],
    categoryGrades: []
  };

  const baseAction: RecommendationResult = {
    id: 'act1',
    title: 'Eat less meat',
    description: 'Switch to a plant based diet.',
    category: 'diet',
    baseCarbonSavings: 50,
    baseMoneySavings: 10,
    effort: 'medium',
    cost: 'low',
    confidence: 0.9,
    whyItMatters: 'Less animal products',
    lifestyleTags: [],
    roiScore: 85,
    relevanceReason: 'Directly targets diet'
  };

  beforeEach(() => {
    vi.clearAllMocks();
    process.env.GEMINI_API_KEY = 'mock_api_key';
  });

  it('should return fallback profile summary if GEMINI_API_KEY is not set', async () => {
    delete process.env.GEMINI_API_KEY;
    const res = await generateProfileSummary(baseAnswers, baseFootprint);
    expect(res.personaTitle).toBe('Veggie Saver');
    expect(res.topOpportunity).toBe('Optimize your daily routines.');
  });

  it('should successfully parse profile summary from Gemini', async () => {
    mockGenerateContent.mockResolvedValue({
      text: JSON.stringify({
          personaTitle: 'AI Generated Title',
          personaSummary: 'AI Summary',
          topOpportunity: 'AI Opportunity'
        })
    });

    const res = await generateProfileSummary(baseAnswers, baseFootprint);
    expect(res.personaTitle).toBe('AI Generated Title');
    expect(res.personaSummary).toBe('AI Summary');
  });

  it('should fallback gracefully on API error for profile summary', async () => {
    mockGenerateContent.mockRejectedValue(new Error('API Failure'));

    const res = await generateProfileSummary(baseAnswers, baseFootprint);
    expect(res.personaTitle).toBe('Veggie Saver');
  });

  it('should generate recommendation explanation', async () => {
    mockGenerateContent.mockResolvedValue({
      text: JSON.stringify({
          headline: 'Wow!',
          explanation: 'Because it saves lots of CO2',
          whyItFits: 'Matches your diet'
        })
    });

    const res = await generateRecommendationExplanation(baseAction, baseFootprint);
    expect(res.headline).toBe('Wow!');
    expect(res.whyItFits).toBe('Matches your diet');
  });

  it('should fallback gracefully on API error for recommendation explanation', async () => {
    mockGenerateContent.mockRejectedValue(new Error('API Failure'));
    const res = await generateRecommendationExplanation(baseAction, baseFootprint);
    expect(res.headline).toBe('A Great Choice');
  });

  it('should generate objection handler', async () => {
    mockGenerateContent.mockResolvedValue({
      text: JSON.stringify({ fallbackAction: baseAction.title, reason: 'Cheaper', nextBestStep: 'Check schedules' }),
    });

    const res = await generateObjectionHandler('Buy a Tesla', [baseAction], baseFootprint);
    expect(res).toEqual({ fallbackAction: baseAction.title, reason: 'Cheaper', nextBestStep: 'Check schedules' });
  });

  it('never suggests the action the user just rejected', async () => {
    mockGenerateContent.mockResolvedValue({
      text: JSON.stringify({ fallbackAction: 'Buy a Tesla', reason: 'Cheaper', nextBestStep: 'Check schedules' }),
    });

    const res = await generateObjectionHandler('Buy a Tesla', [baseAction], baseFootprint);
    expect(res.fallbackAction).toBe(baseAction.title);
    expect(res.reason).not.toBe('Cheaper');
  });

  it('should generate share caption', async () => {
    mockGenerateContent.mockResolvedValue({
      text: JSON.stringify({
          caption: 'My footprint is tiny!',
          hashtags: ['#green']
        })
    });

    const res = await generateShareCaption('Veggie Saver', 'Eat less meat', baseFootprint);
    expect(res.caption).toBe('My footprint is tiny!');
    expect(res.hashtags).toContain('#green');
  });

  it('should generate weekly reflection', async () => {
    mockGenerateContent.mockResolvedValue({
      text: JSON.stringify({
          summary: 'Good week',
          focusNextWeek: 'Eat beans',
          motivationLine: 'Keep going'
        })
    });

    const res = await generateWeeklyReflection(baseFootprint, 1, 4);
    expect(res.summary).toBe('Good week');
  });

  it('accepts JSON wrapped in a Markdown fence', async () => {
    const reply = { personaTitle: 'Fenced', personaSummary: 's', topOpportunity: 'o' };
    mockGenerateContent.mockResolvedValue({ text: '```json\n' + JSON.stringify(reply) + '\n```' });
    expect(await generateProfileSummary(baseAnswers, baseFootprint)).toEqual(reply);
  });

  it('asks for the expected schema', async () => {
    mockGenerateContent.mockResolvedValue({ text: '{}' });
    await generateProfileSummary(baseAnswers, baseFootprint);
    expect(mockGenerateContent.mock.calls[0][0].config.responseJsonSchema).toMatchObject({
      type: 'object',
      required: ['personaTitle', 'personaSummary', 'topOpportunity'],
    });
  });
});
