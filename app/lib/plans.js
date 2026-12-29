// Monthly plans for the hosted studio (carried over from the cloud build; proposed launch prices).
// Lives in app/lib so the studio page (app/app.js) and the Worker (src/hosted/api.js) share one list.
// `generations` = ad packs a customer may write in a month, revisions included. The Worker enforces it.
// `posters` and `videos` describe what the plan promises; video is made by hand for now.
export const PLANS = [
  { id: 'starter', name: 'Starter', price: 1499, posters: 10, videos: 0, generations: 30 },
  { id: 'business', name: 'Business', price: 4999, posters: 10, videos: 4, generations: 30 },
  { id: 'premium', name: 'Premium', price: 9999, posters: 20, videos: 8, generations: 60 },
];

export const PLAN_IDS = PLANS.map((p) => p.id);
export const planById = (id) => PLANS.find((p) => p.id === id) || null;
