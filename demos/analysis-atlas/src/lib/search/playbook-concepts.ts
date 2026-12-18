/** Playbook id -> everyday business phrases that point at it. Same idea as concepts.ts, but for the eight playbooks: a query
 *  that holds one of these phrases gets a bonus for that playbook and counts the phrase's words as explained by it.
 *  Phrases are stemmed like the text (normalize: ing/ed/es/s/ly), so list both 'leave' and 'leaving'. Plain data, no code. */
export const PLAYBOOK_CONCEPTS: Record<string, string[]> = {
  'analyse-a-survey': ['survey', 'surveys', 'questionnaire', 'respondent', 'respondents', 'poll', 'satisfaction', 'satisfied', 'feedback', 'ratings', 'rating',
    'answer differently', 'unhappy', 'engagement', 'opinion', 'opinions'],
  'reduce-churn': ['churn', 'cancel', 'cancels', 'cancelled', 'cancelling', 'cancellation', 'leave', 'leaves', 'leaving', 'left', 'quit', 'quitting', 'drop out', 'dropping out',
    'stop renewing', 'stopped renewing', 'not renewing', 'renewal', 'renewals', 'lapse', 'lapsed', 'win back', 'winning back', 'retention', 'retain', 'keep customers', 'lost customers',
    'lose customers', 'subscriber', 'subscribers', 'subscription', 'members', 'stay', 'staying'],
  'diagnose-a-sales-drop': ['sales fell', 'revenue fell', 'fell', 'fall', 'falling', 'fallen', 'dropped', 'drop', 'dropping', 'down', 'dip', 'dipped', 'slump', 'slumped', 'decline', 'declined',
    'declining', 'lower than', 'below', 'fewer orders', 'fewer sales', 'lost sales', 'lost revenue', 'takings', 'went wrong', 'what happened', 'fell off', 'off a cliff', 'nosedive', 'plunge', 'plunged', 'tanked'],
  'pricing-and-revenue': ['price', 'prices', 'pricing', 'priced', 'charge', 'charging', 'fee', 'fees', 'fare', 'cost of', 'cheaper', 'expensive', 'discount', 'discounts', 'raise prices', 'bump up',
    'price rise', 'price cut', 'willing to pay', 'sensitive to price', 'price sensitive', 'sensitivity', 'markup', 'afford', 'worth paying'],
  'run-an-ab-test': ['ab test', 'split test', 'version a', 'version b', 'variant', 'variants', 'two versions', 'half the visitors', 'half the users', 'half the customers', 'half of the visitors', 'half of the users', 'half the list', 'two groups of visitors', 'which one performed better',
    'control group', 'test group', 'did it win', 'which won', 'which version', 'statistically significant', 'by chance'],
  'forecast-demand': ['forecast', 'forecasts', 'forecasting', 'predict demand', 'demand', 'stock', 'restock', 'out of stock', 'running out', 'overstock', 'inventory', 'roster', 'rostering', 'staffing',
    'how many staff', 'next month', 'next quarter', 'next week', 'next year', 'weeks ahead', 'months ahead', 'peak season', 'busy season', 'order quantity'],
  'segment-customers': ['segment', 'segments', 'segmentation', 'persona', 'personas', 'cluster customers', 'cluster buyers', 'cluster users', 'cluster my customers', 'kinds of customers', 'types of customers', 'kinds of people', 'type of customer',
    'different kinds', 'behave alike', 'behave similarly', 'similar customers', 'customer groups', 'groups of customers', 'groups of buyers', 'tailor', 'different messages', 'best customers', 'habits', 'fall into groups', 'distinct groups', 'types of buyers', 'loyal customers'],
  'credit-campaigns': ['channel', 'channels', 'campaign', 'campaigns', 'attribution', 'attribute', 'advert', 'adverts', 'advertising', 'ad spend', 'ads', 'social ad', 'search ad', 'paid search', 'marketing',
    'marketing budget', 'ad budget', 'claim credit', 'gets credit', 'deserve credit', 'give credit', 'promotion', 'promo', 'return on spend', 'roas', 'emailed', 'newsletter'],
};
