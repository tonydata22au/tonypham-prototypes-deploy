/** The three Try chips on the landing page. `text` is copied word for word from tests/fixtures/scenarios.json. */
export const TRY_SCENARIOS = [
  { id: 'checkout-button', label: 'Did my checkout change work?', text: "I changed my app's checkout button and want to know if sales actually went up without an A/B test" },
  { id: 'two-ads', label: 'Which ad is better?', text: 'I ran two different ads and want to know which one is better at getting people to sign up' },
  { id: 'price-and-demand', label: 'Do higher prices cut demand?', text: 'Do higher prices go with lower demand? It is not a straight line, but it keeps going one way' },
] as const;
