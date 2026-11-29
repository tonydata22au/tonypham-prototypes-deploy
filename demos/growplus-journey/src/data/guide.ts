// Learning content for each checkpoint: verified facts, how to apply it to your own product,
// and where AI could help. AI ideas are proposals: they name the number to track, never a promised gain.
import type { SOURCES } from './fixture';
import type { HotspotId, StageId } from './types';

type SourceKey = keyof typeof SOURCES;

export interface Fact {
  text: string;
  source: SourceKey;
}

export interface Apply {
  record: string;
  id: string;
  check: string;
}

export type Maturity = 'In wide use' | 'Growing' | 'Early' | 'Research';

export interface AiIdea {
  title: string;
  does: string;
  data: string;
  measure: string;
  maturity: Maturity;
  firstStep: string;
  source?: SourceKey;
}

export const FACTS: Partial<Record<HotspotId, Fact[]>> = {
  'milking-station': [
    { text: 'Nutifood says the NutiMilk farm covers more than 1,000 ha, about 800 m above sea level.', source: 'farm' },
    { text: 'Nutifood says more than 7,000 dairy cows live on the farm.', source: 'farm' },
    { text: 'Nutifood says each cow gives about 25 L of milk a day, below the usual 28 L, to protect milk quality.', source: 'farm' },
    { text: 'Nutifood says it imported 3,300 Holstein Friesian cows from the US at the end of 2021.', source: 'farm' },
  ],
  'raw-milk-silo': [
    { text: 'Nutifood says its farm milk has 3.5 g protein and 4.0 g fat per 100 mL.', source: 'farm' },
    { text: 'Nutifood says 40 nutrition measures are tracked every day for each cow.', source: 'farm' },
    { text: 'Nutifood says the farm is about 1 hour from its factory.', source: 'nutimilk' },
  ],
  'ingredient-warehouse': [
    {
      text: 'Nutifood names these nutrients on the GrowPLUS+ Red page: 2′-FL HMO, FOS and inulin (the FDI formula), MCT, lysine, iron, zinc, calcium, vitamin D3, DHA, choline and taurine.',
      source: 'product',
    },
  ],
  'mixing-station': [{ text: 'Nutifood says its Swedish research institute (NNRIS) created the FDI formula used in GrowPLUS+.', source: 'farm' }],
  'uht-unit': [{ text: 'Nutifood says its factories use machines from Japan, Germany and Sweden, and hold ISO 9001, FDA, HACCP and GMP certifications.', source: 'farm' }],
  'aseptic-filler': [
    { text: 'Nutifood says its Hưng Yên 2 factory makes ready-to-drink formulated milk on lines rated at 24,000 packs an hour.', source: 'farm' },
    { text: 'Nutifood says its Bình Dương factories make all its product lines.', source: 'farm' },
  ],
  'fg-warehouse': [{ text: 'A 2023 mortgage filing reported by Việt Nam Kinh tế lists a 1,935 m² warehouse at Nutifood’s Bình Dương plant.', source: 'warehouse' }],
  'smart-shelf': [{ text: 'The label says the drink keeps for 8 months from the manufacturing date.', source: 'product' }],
  'shopper-phone': [{ text: 'Nutifood lists 162 kcal and 5.9 g protein for the 180 mL original carton.', source: 'product' }],
};

/** "Apply it to your product": the same three questions at every checkpoint. */
export const APPLY: Record<HotspotId, Apply> = {
  'milking-station': {
    record: 'Where and when each raw material was collected.',
    id: 'A lot number for each collection, plus a tag on its container.',
    check: 'The quantity and the collection time.',
  },
  'raw-milk-silo': {
    record: 'The storage condition over time, such as temperature.',
    id: 'The tank or room ID and the sensor ID.',
    check: 'Every reading against your own limit.',
  },
  'ingredient-warehouse': {
    record: 'Every ingredient lot that arrives, with its supplier and weight.',
    id: 'The supplier’s lot number, linked to your own internal lot number.',
    check: 'A test before use. Keep the lot in quarantine until it passes.',
  },
  'mixing-station': {
    record: 'Which ingredient lots go into each batch.',
    id: 'A new batch ID, created here and linked to every input lot.',
    check: 'The recipe values, such as solids or weights, against your specification.',
  },
  'uht-unit': {
    record: 'The values of your most important process step.',
    id: 'The machine ID and the batch ID.',
    check: 'The critical limit for that step, such as a temperature and a time.',
  },
  'aseptic-filler': {
    record: 'Which unit goes into which case.',
    id: 'A unit ID printed on each pack, and a case ID on each case.',
    check: 'A final quality release before anything ships.',
  },
  'fg-warehouse': {
    record: 'Where every finished pallet is stored, and whether it may ship.',
    id: 'A pallet ID linked to its case IDs and a rack place.',
    check: 'Nothing ships while its batch is on hold.',
  },
  'rfid-dock-gate': {
    record: 'Every case or pallet that leaves, and its destination.',
    id: 'The case or pallet ID (barcode or RFID), linked to a shipment ID.',
    check: 'Each leaving case must exist in your production records.',
  },
  'delivery-van': {
    record: 'Transport times and conditions.',
    id: 'The vehicle ID and the shipment ID.',
    check: 'The conditions against your own transport rule.',
  },
  'receiving-scanner': {
    record: 'What each customer site receives.',
    id: 'The shipment ID and every case ID in it.',
    check: 'The received cases must match the dispatched cases.',
  },
  'smart-shelf': {
    record: 'Stock and expiry dates where products are sold.',
    id: 'The shelf or location ID and the case ID.',
    check: 'Every unit is in date and was handled within your rule.',
  },
  'carton-qr': {
    record: 'A scannable code on every unit.',
    id: 'A unit ID inside the code; standards such as GS1 Digital Link exist for this.',
    check: 'Every code opens the right batch record.',
  },
  'shopper-phone': {
    record: 'What your customers see after a scan.',
    id: 'The unit ID, linked to its batch.',
    check: 'Every fact shown comes from a verified record.',
  },
};

/** Where AI could help. Maturity is our rough assessment, not a measured result. */
export const AI: Record<HotspotId, AiIdea> = {
  'milking-station': {
    title: 'Spot sick cows early',
    does: 'A model watches each cow’s milk records, activity and feeding. It flags cows that may be getting ill before staff notice.',
    data: 'Milking robot records, activity collars and the daily nutrition measures for each cow.',
    measure: 'Milk per cow, vet treatments and days of lost milk.',
    maturity: 'In wide use',
    firstStep: 'Keep one clean daily record per animal, with a stable animal ID.',
  },
  'raw-milk-silo': {
    title: 'Warn before the milk warms up',
    does: 'A model learns the normal cooling curve. It warns when a tank cools too slowly or a compressor starts to fail.',
    data: 'Tank temperature readings, compressor power and fill levels over time.',
    measure: 'Minutes above the temperature limit and rejected loads.',
    maturity: 'Growing',
    firstStep: 'Log tank temperature every few minutes and keep the history.',
  },
  'ingredient-warehouse': {
    title: 'Test the riskiest lots first',
    does: 'A model ranks incoming lots by risk, from supplier history and past test results. The lab tests high-risk lots more deeply. Camera reading of bag labels can also cut typing errors.',
    data: 'Supplier test history, certificates of analysis and photos of bag labels.',
    measure: 'Lab hours per lot, quarantine time and failed lots found.',
    maturity: 'Growing',
    firstStep: 'Store every test result against the supplier and the lot number.',
  },
  'mixing-station': {
    title: 'Predict the mix before the lab does',
    does: 'A "soft sensor" estimates the solids in the tank from flow, temperature and weights. It alerts the operator before the batch drifts from the recipe.',
    data: 'Ingredient weights, water flow, tank temperature and past lab results.',
    measure: 'Batches that need rework and time to release a batch.',
    maturity: 'Growing',
    firstStep: 'Pair each lab result with the machine readings at the same moment.',
  },
  'uht-unit': {
    title: 'Clean the heat exchanger at the right time',
    does: 'Milk deposits slowly coat the heat exchanger. A model estimates the deposit from process data and suggests when to inspect or clean. Quality release stays a separate human step.',
    data: 'Product and heating-medium temperatures, flow and the exchanger’s geometry.',
    measure: 'Warning lead time, false alarms per run and cleaning downtime.',
    maturity: 'Research',
    firstStep: 'Record temperatures and flow for every run, with the cleaning dates.',
    source: 'fouling',
  },
  'aseptic-filler': {
    title: 'Check every seal with a camera',
    does: 'Cameras with a vision model check each carton’s seal, straw and printed code at line speed. Machine data can also predict a breakdown before it stops the line.',
    data: 'Line camera images labelled good or bad, plus machine stop records.',
    measure: 'Defect rate, unplanned stops and overall equipment effectiveness (OEE).',
    maturity: 'In wide use',
    firstStep: 'Save images of real defects with a label, so a model can learn from them.',
  },
  'fg-warehouse': {
    title: 'Keep the right stock in the right place',
    does: 'A model suggests rack places and pick order so forklifts travel less. It also warns when stock will run low or when pallets near their expiry should ship first.',
    data: 'Warehouse system records, pick history, forecasts and expiry dates.',
    measure: 'Forklift travel per pallet, days of stock and expired pallets.',
    maturity: 'Growing',
    firstStep: 'Record every pallet move in a warehouse system, with a time and a place.',
  },
  'rfid-dock-gate': {
    title: 'Send the right stock to each route',
    does: 'A forecast model predicts next week’s demand per route, using promotions, holidays such as Tết and past stockouts. A planner then decides the allocation.',
    data: 'Sales by route and week, promotion calendars, holidays and stockout flags.',
    measure: 'Forecast error on later weeks, service level and expired cases.',
    maturity: 'Growing',
    firstStep: 'Keep weekly sales per route, and mark the weeks with promotions or stockouts.',
    source: 'forecast',
  },
  'delivery-van': {
    title: 'Plan faster delivery routes',
    does: 'A route optimizer orders the stops using traffic patterns and delivery windows. It also predicts arrival times for each store.',
    data: 'GPS traces, store delivery windows, past travel times and orders.',
    measure: 'On-time deliveries, kilometres per drop and fuel used.',
    maturity: 'In wide use',
    firstStep: 'Record planned and actual arrival times for every stop.',
  },
  'receiving-scanner': {
    title: 'Match deliveries automatically',
    does: 'Software compares the scanned cases with the dispatch list as they arrive. AI sorts the mismatches and suggests the likely cause.',
    data: 'Dispatch lists, receiving scans and past mismatch reasons.',
    measure: 'Receiving time per delivery and unresolved mismatches.',
    maturity: 'Early',
    firstStep: 'Scan every case on arrival, not just the shipment paperwork.',
  },
  'smart-shelf': {
    title: 'See empty and short-dated shelves',
    does: 'Shelf cameras or sensors with a vision model spot gaps and stock close to expiry. Staff get a list of what to refill or mark down.',
    data: 'Shelf images or weights, the planogram and expiry dates per case.',
    measure: 'On-shelf availability and expired units thrown away.',
    maturity: 'Growing',
    firstStep: 'Record the expiry date of each case when it goes onto the shelf.',
  },
  'carton-qr': {
    title: 'Spot fake or diverted products',
    does: 'A model looks at scan patterns. One code scanned in many cities at once can point to copied codes. Scans also show where demand is.',
    data: 'Scan time, rough location and the unit ID in each scan.',
    measure: 'Suspicious scans found and scans per region.',
    maturity: 'Early',
    firstStep: 'Give every unit its own code, not one code per product.',
  },
  'shopper-phone': {
    title: 'Answer shoppers’ questions in plain words',
    does: 'An AI assistant answers questions about origin, storage and nutrition. It may use only verified label and batch data, and it gives no medical advice.',
    data: 'Verified label data, the batch record and approved answers.',
    measure: 'Questions answered correctly and questions handed to a person.',
    maturity: 'Early',
    firstStep: 'Write the approved facts the assistant may use, and nothing else.',
  },
};

/** The checklist page groups the "Apply it" questions by stage. */
export const STAGE_GOALS: Record<StageId, string> = {
  farm: 'Know where every raw material comes from.',
  factory: 'Link every input lot to the batch, and every unit to a case.',
  depot: 'Know which cases left, where they went and how they travelled.',
  store: 'Confirm what arrived and keep it in date on the shelf.',
  consumer: 'Let customers check the record behind every unit.',
};

/** The Avery Dennison posting the user asked about, mapped onto this demo. */
export const ROLE = {
  title: 'Demand & material planning data analyst',
  company: 'Avery Dennison, Ho Chi Minh City',
  url: 'https://jobs.smartrecruiters.com/AveryDennison/744000159560419-demand-material-planning-data-analyst',
  summary:
    'Avery Dennison makes labels, RFID tags and packaging materials, such as the tags this demo reads at the dock gate. This planner makes sure the right materials are in stock at the right time. The planner uses forecasts and data to decide what to order and when.',
  duties: [
    { quote: 'Analyze and plan material needs to maintain optimal inventory levels.', fits: 'ingredient-warehouse' as HotspotId },
    { quote: 'Monitor reorder points to ensure timely stock replenishment.', fits: 'ingredient-warehouse' as HotspotId },
    { quote: 'Daily review to release PR/PO.', fits: 'ingredient-warehouse' as HotspotId },
    { quote: 'negotiating lead times with suppliers to ensure timely deliveries', fits: 'ingredient-warehouse' as HotspotId },
    { quote: 'Working with Sales/Finance to analyze forecast abnormalities.', fits: 'rfid-dock-gate' as HotspotId },
    { quote: 'Cooperating with material planner in other AD sites … to share/buying excess stock.', fits: 'fg-warehouse' as HotspotId },
  ],
  where: 'In this demo, the same work happens at the ingredient warehouse (what to order and when), the finished-goods warehouse (how much stock to hold) and the dispatch planner (next week’s forecast).',
};

export interface Risk {
  rank: number;
  hotspot: HotspotId;
  title: string;
  affects: 'Price' | 'Shelf availability' | 'Price and shelf availability';
  why: string;
  evidence: Array<{ text: string; label: string; url: string }>;
  watch: string;
  reduce: string;
}

/** Where the chain is most exposed, ranked from public evidence. Each line names its source. */
export const RISKS: Risk[] = [
  {
    rank: 1,
    hotspot: 'ingredient-warehouse',
    title: 'Imported milk powder',
    affects: 'Price and shelf availability',
    why: 'GrowPLUS+ ready-to-drink is made from milk powder. Most of that powder comes from abroad. A price jump or a late ship reaches the factory within weeks.',
    evidence: [
      { text: 'The Vietnam Dairy Association chair said about 60% of the raw material for powdered milk is imported (2022).', label: 'VnExpress, 26 Jul 2022', url: 'https://vnexpress.net/nganh-sua-truoc-ap-luc-gia-nguyen-lieu-dau-vao-cao-ky-luc-4487622.html' },
      { text: 'About 70% of the raw material for UHT and flavoured milk comes from reconstituted imported powder; New Zealand supplied about 30.5% of 2025 dairy imports.', label: 'Dân trí, 13 Aug 2026', url: 'https://dantri.com.vn/kinh-doanh/thi-truong-sua-viet-nam-tang-manh-new-zealand-dan-dau-nguon-cung-20260813083641740.htm' },
      { text: 'Vinamilk said raw-milk material prices rose 60–70% in the first half of 2022, and Nutifood was among the firms affected.', label: 'VnExpress, 26 Jul 2022', url: 'https://vnexpress.net/nganh-sua-truoc-ap-luc-gia-nguyen-lieu-dau-vao-cao-ky-luc-4487622.html' },
    ],
    watch: 'World milk powder prices, the exchange rate, days of powder in stock and supplier lead times.',
    reduce: 'Hold safety stock, buy ahead for some months, use more than one supplier country, and plan with forecasts.',
  },
  {
    rank: 2,
    hotspot: 'smart-shelf',
    title: 'Cost passed on to the shelf price',
    affects: 'Price',
    why: 'Raw materials are a large share of a dairy maker’s cost. When they rise, the maker either raises the shelf price or earns less.',
    evidence: [
      { text: 'Vinamilk said raw materials make up as much as 50% of its production cost, and it buys 3–6 months ahead.', label: 'Tạp chí Công Thương, 12 Feb 2025', url: 'https://tapchicongthuong.vn/vinamilk--vnm-gia-nguyen-lieu-nhap-khau-tang--da-chuan-bi-truoc-3-6-thang-133073.htm' },
      { text: 'Whole milk powder rose 10–15% in 2024, according to Global Dairy Trade data cited there.', label: 'Tạp chí Công Thương, 12 Feb 2025', url: 'https://tapchicongthuong.vn/vinamilk--vnm-gia-nguyen-lieu-nhap-khau-tang--da-chuan-bi-truoc-3-6-thang-133073.htm' },
      { text: 'In 2022, retail milk prices rose 5–10% while raw-material prices rose far more.', label: 'VnExpress, 26 Jul 2022', url: 'https://vnexpress.net/nganh-sua-truoc-ap-luc-gia-nguyen-lieu-dau-vao-cao-ky-luc-4487622.html' },
    ],
    watch: 'Cost per carton, shelf price versus competitors and sales after each price change.',
    reduce: 'Agree price reviews with retailers early, and use forecasts to time purchases.',
  },
  {
    rank: 3,
    hotspot: 'mixing-station',
    title: 'A specialty ingredient from one region',
    affects: 'Shelf availability',
    why: 'The FDI formula needs 2′-FL HMO. If that single source is late, the factory cannot make the batch as labelled, so cartons can run short.',
    evidence: [
      { text: 'Nutifood says the 2′-FL HMO in GrowPLUS+ is 100% imported from Europe (GrowPLUS+ fruit-flavour page).', label: 'Nutifood product page', url: 'https://nutifood.com.vn/san-pham/nutifood-grow-plus-vi-trai-cay' },
    ],
    watch: 'Weeks of HMO in stock, open orders and supplier delivery dates.',
    reduce: 'Hold a larger safety stock of rare ingredients and qualify a second supplier.',
  },
];
