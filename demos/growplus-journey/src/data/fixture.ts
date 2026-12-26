import type { Hotspot, Lot, ScheduleEntry, Stage, TraceEvent } from './types';

// Every value in this file is simulated scenario data unless a source is named next to it.

export const BATCH_ID = 'NTF-2026-889';
export const OTHER_BATCH_ID = 'NTF-2026-887';
/** The farm records belong to a NutiMilk fresh-milk lot, so they never enter this carton's trace. */
export const FARM_BATCH_ID = 'NUTIMILK-261021';
export const TIME_ZONE = 'Asia/Ho_Chi_Minh';

export const SOURCES = {
  product: {
    label: 'Nutifood: GrowPLUS+ Red ready-to-drink formats and nutrition',
    url: 'https://nutifood.com.vn/gia-sua-growplus-do-pha-san-397',
  },
  ranking: {
    label: 'Nutifood: GrowPLUS+ revenue ranking announcement',
    url: 'https://nutifood.com.vn/nutifood-growplus-tu-hao-la-nhan-hieu-dung-dau-doanh-thu-sua-bot-tre-em-58',
  },
  recombined: {
    label: 'Tetra Pak Dairy Processing Handbook: Recombined milk products',
    url: 'https://dairyprocessinghandbook.tetrapak.com/chapter/recombined-milk-products',
  },
  fouling: {
    label: 'Jiang & Ghanbari (2026), milk fouling in heat exchangers, Food and Bioproducts Processing',
    url: 'https://doi.org/10.1016/j.fbp.2026.01.024',
  },
  forecast: {
    label: 'Mozher, Fquiyeh, Lmariouh & Soulhi (2025), dairy demand forecasting, Eng. Proc. 97(1) 48',
    url: 'https://doi.org/10.3390/engproc2025097048',
  },
  farm: {
    label: 'Nutifood: From farm to product (NutiMilk 6S farm, factories, NNRIS)',
    url: 'https://nutifood.com.vn/goodness-from-farm-to-glass',
  },
  warehouse: {
    label: 'Việt Nam Kinh tế (2023): Nutifood Bình Dương plant and warehouse in a mortgage filing',
    url: 'https://vietnamkinhte.vn/nutifood-binh-duong-the-chap-nha-xuong-van-phong-tai-ngan-hang.html',
  },
  nutimilk: {
    label: 'Nutifood: NutiMilk fresh milk (farm about 1 hour from the factory)',
    url: 'https://nutifood.com.vn/san-pham/sua-tuoi-tuoi-sach-nutimilk',
  },
} as const;

export const PRODUCT = {
  name: 'Nutifood GrowPLUS+ Red original',
  format: '180 mL ready-to-drink carton',
  short: 'GrowPLUS+ Red · Original · 180\u00a0mL',
  // Source: SOURCES.product (label states 8 months from the manufacturing date).
  shelfLifeMonths: 8,
  // Source: SOURCES.product, per 180 mL original carton.
  nutrition: [
    { label: 'Energy', value: 162, unit: 'kcal' },
    { label: 'Protein', value: 5.9, unit: 'g' },
    { label: 'Fat', value: 7.0, unit: 'g' },
    { label: 'Total sugars', value: 13.5, unit: 'g' },
    { label: 'Calcium', value: 205, unit: 'mg' },
  ],
  rankingNote:
    'Nutifood reports a revenue ranking for GrowPLUS+. The ranking compares brands sold in two Vietnamese segments: children’s powdered milk and ready-to-drink powdered milk. Among brands sold in both segments, GrowPLUS+ led on revenue in stated periods up to December 2023. The ranking leaves out MM Mega Market Vietnam. The ranking covers the whole GrowPLUS+ brand family. This 180 mL carton is one representative product.',
} as const;

export const IDS = {
  supplierLot: 'LOT-MPW-2610-07', // the milk powder lot: the main dairy ingredient of this batch
  farmLot: 'NM-261021-A', // NutiMilk fresh-milk lot: Nutifood's farm, not an ingredient of this carton
  rfidTag: 'RFID-CV-0412',
  carton: 'CTN-889-004217',
  case: 'CASE-889-0175',
  pallet: 'PAL-889-0012',
  batchCases: ['CASE-889-0174', 'CASE-889-0175', 'CASE-889-0176'],
  shipment: 'SHP-261025-031',
  otherBatchCase: 'CASE-887-0412',
  // 0614141 is the GS1 example company prefix, so this EPC cannot collide with a real one.
  epc: 'urn:epc:id:sscc:0614141.1889000175',
  store: 'Store ST-0716 (illustrative)',
  packageId: 'https://trace.example.com/c/CTN-889-004217',
} as const;

export const MANUFACTURED_ON = '2026-10-22';
export const BEST_BEFORE = '2027-06-22'; // 8 months after manufacture, per the label rule above.

export const STAGES: Stage[] = [
  { id: 'farm', index: 1, name: 'Farm', place: 'NutiMilk 6S farm, Mang Yang, Gia Lai (Nutifood’s fresh-milk source)', site: 'Mang Yang, Gia Lai' },
  { id: 'factory', index: 2, name: 'Factory', place: 'Bình Dương (illustrative site; Nutifood says these factories make all its lines)', site: 'Bình Dương (illustrative)' },
  { id: 'depot', index: 3, name: 'Depot', place: 'Thủ Đức, Ho Chi Minh City (illustrative depot)', site: 'Thủ Đức (illustrative)' },
  { id: 'store', index: 4, name: 'Store', place: 'Neighbourhood store ST-0716 (illustrative)', site: 'Store ST-0716 (illustrative)' },
  { id: 'consumer', index: 5, name: 'Shopper', place: 'Outside the store', site: 'Outside the store' },
];

export const LOTS: Lot[] = [
  // Nutifood names these nutrients on the GrowPLUS+ Red page. Lot numbers, suppliers and amounts are simulated.
  { lotId: 'LOT-MPW-2610-07', material: 'Milk powder', supplier: 'Illustrative dairy-ingredient supplier', origin: 'Simulated' },
  { lotId: 'LOT-FAT-2609-14', material: 'Fat blend including MCT', supplier: 'Illustrative ingredient supplier A', origin: 'Simulated' },
  { lotId: 'LOT-FDI-2610-02', material: 'FDI premix: 2′-FL HMO, FOS and inulin', supplier: 'Illustrative ingredient supplier B', origin: 'Simulated' },
  { lotId: 'LOT-VMX-2610-05', material: 'Vitamin and mineral premix (iron, zinc, calcium, vitamin D3)', supplier: 'Illustrative ingredient supplier C', origin: 'Simulated' },
];

export const HOTSPOTS: Hotspot[] = [
  {
    id: 'milking-station',
    stageId: 'farm',
    name: 'Automated milking station',
    modelled: 'Cows, a cow barn, a milking robot, a collection pipe and a tagged collection tank.',
    explanation:
      'This is Nutifood’s NutiMilk 6S dairy farm in Mang Yang, Gia Lai. A robot milks the cows. The milk then flows down a pipe into a tagged collection tank. This fresh milk goes to Nutifood’s NutiMilk products. It is not an ingredient of this GrowPLUS+ carton.',
    question: 'Where does Nutifood’s fresh milk come from?',
    awaiting: 'No milk collected yet.',
  },
  {
    id: 'raw-milk-silo',
    stageId: 'farm',
    name: 'Raw milk chilling silo',
    modelled: 'A tall steel tank with a cooling jacket, a temperature sensor, an outlet valve and a hose to the tanker.',
    explanation:
      'Fresh milk from the robot goes into the silo. The silo cools the milk to 4 °C. A tanker then takes the cold milk to a Nutifood fresh-milk factory. GrowPLUS+ ready-to-drink does not use this milk. GrowPLUS+ ready-to-drink is made from milk powder.',
    question: 'How is fresh milk kept cold before it leaves the farm?',
    awaiting: 'No temperature reading yet.',
  },
  {
    id: 'ingredient-warehouse',
    stageId: 'factory',
    name: 'Ingredient warehouse',
    modelled: 'Pallets of 25 kg powder bags, a weighing scale, a quarantine area, a sampling bench and a forklift.',
    explanation:
      'GrowPLUS+ ready-to-drink starts as dry ingredients. A truck delivers milk powder, a fat blend and two nutrient premixes. The warehouse weighs each lot and keeps it in quarantine. The lab tests a sample from every lot. Only released lots can go to mixing.',
    question: 'Which ingredient lots went into this batch, and were they checked first?',
    awaiting: 'The ingredients have not arrived yet.',
  },
  {
    id: 'mixing-station',
    stageId: 'factory',
    name: 'Mixing station',
    modelled: 'A bag-tipping hopper, treated-water tanks and a stirred mixing tank.',
    explanation:
      'Workers tip the powder bags into a hopper. The powder falls into warm treated water and dissolves. Then the fat blend and the nutrient premixes go in. This mix starts batch NTF-2026-889. A check compares the solids in the mix with the recipe.',
    question: 'Was the mix made from the right lots and the right recipe?',
    awaiting: 'Mixing has not started yet.',
  },
  {
    id: 'uht-unit',
    stageId: 'factory',
    name: 'UHT treatment unit',
    modelled: 'A homogenizer, a plate heat exchanger, a holding tube and an aseptic buffer tank.',
    explanation:
      'First, the homogenizer breaks the fat into tiny droplets. Then the mix is heated to 137 °C for 4 seconds and cooled. These steps happen inside closed pipes. UHT means ultra-high temperature.',
    question: 'Was the batch heated properly?',
    awaiting: 'The batch has not been heated yet.',
  },
  {
    id: 'aseptic-filler',
    stageId: 'factory',
    name: 'Aseptic filling line',
    modelled: 'Cartons move under a filling head, get sealed and receive a straw; then a robot arm packs them into a case.',
    explanation: 'A machine fills each carton without letting germs in. The machine then seals the carton and prints a code on it. Next, a straw is glued onto the carton. A robot arm then packs 48 cartons into each case. Later, a separate quality check releases the batch.',
    question: 'Which case is this carton in, and did the batch pass its check?',
    awaiting: 'No cartons filled yet.',
  },
  {
    id: 'fg-warehouse',
    stageId: 'factory',
    name: 'Finished-goods warehouse',
    modelled: 'Pallet racks of finished cases, a forklift and a warehouse computer next to the factory.',
    explanation:
      'Full cases go onto pallets. A forklift moves each pallet into a rack in the warehouse. The warehouse system records the pallet, its cases and its rack place. The pallet stays on hold until the quality release. Then a truck takes it to the distribution centre.',
    question: 'Where is this case stored, and can it ship yet?',
    awaiting: 'No pallet stored yet.',
  },
  {
    id: 'rfid-dock-gate',
    stageId: 'depot',
    name: 'RFID dock gate',
    modelled: 'A conveyor belt carries cases through a gate with radio antennas at the loading dock.',
    explanation: 'At the warehouse, each case rides a belt through a gate. The gate reads the radio tag on the case automatically. The gate then records the delivery and the store for that case.',
    question: 'Did the case from the factory leave on this delivery?',
    awaiting: 'The case has not left the warehouse yet.',
  },
  {
    id: 'delivery-van',
    stageId: 'depot',
    name: 'Delivery van',
    modelled: 'A refrigerated van carrying the cases from the warehouse to the store.',
    explanation: 'The van has a sensor in its cargo area. During the trip, the sensor records the air temperature. The sensor measures the air, not the milk itself.',
    question: 'What was the trip like, and when did the van arrive?',
    awaiting: 'The van has not left yet.',
  },
  {
    id: 'receiving-scanner',
    stageId: 'store',
    name: 'Store receiving scanner',
    modelled: 'Crates, a receiving counter and a handheld scanner by the delivery door.',
    explanation: 'The van arrives at the store. A store worker scans each case. The system then checks each case against the list of cases that left the warehouse.',
    question: 'Did the store get the same case that left the warehouse?',
    awaiting: 'Nothing delivered yet.',
  },
  {
    id: 'smart-shelf',
    stageId: 'store',
    name: 'Smart shelf',
    modelled: 'A shelf of the same cartons, with a shelf label and a stock sensor.',
    explanation: 'A sensor on the shelf counts the cartons. The shelf label shows the best-before date. A handling check uses the van’s temperature readings. The check confirms that the cartons were handled well.',
    question: 'Are these cartons in date and handled well?',
    awaiting: 'Not on the shelf yet.',
  },
  {
    id: 'carton-qr',
    stageId: 'consumer',
    name: 'Carton QR',
    modelled: 'A shopper holding a carton with a QR code.',
    explanation: 'Every carton has a QR code. A shopper scans the code with a phone. The scan finds this carton’s record in batch NTF-2026-889.',
    question: 'Which batch is this carton from?',
    awaiting: 'You can scan once the carton is in the store.',
  },
  {
    id: 'shopper-phone',
    stageId: 'consumer',
    name: 'Shopper’s phone',
    modelled: 'A phone held next to the carton.',
    explanation: 'The shopper scans the carton. The phone then shows where the milk came from and the steps of its journey. The phone also shows the nutrition and the best-before date.',
    question: 'What does the shopper see after scanning?',
    awaiting: 'Waiting for a scan.',
  },
];

const T = (dayTime: string) => `2026-${dayTime}+07:00`;

export const EVENTS: TraceEvent[] = [
  {
    eventId: 'evt-farm-collect-01',
    batchId: FARM_BATCH_ID,
    stageId: 'farm',
    hotspotId: 'milking-station',
    type: 'raw_milk_collected',
    recordedAt: T('10-21T05:40:00'),
    source: 'Demo milking station M-02',
    quantities: { volume: { value: 1820, unit: 'L' } },
    links: { supplierLotId: IDS.farmLot, rfidTag: IDS.rfidTag, vesselId: 'CV-0412' },
    note: 'A fresh-milk lot is created at collection, and the collection tank gets an RFID tag. This milk goes to Nutifood’s NutiMilk products, not to this GrowPLUS+ carton.',
    simulated: true,
  },
  {
    eventId: 'evt-farm-chill-01',
    batchId: FARM_BATCH_ID,
    stageId: 'farm',
    hotspotId: 'raw-milk-silo',
    type: 'raw_milk_chilled',
    recordedAt: T('10-21T07:15:00'),
    source: 'Demo silo sensor S-01',
    measurement: { material: 'raw milk', value: 4, unit: '°C' },
    series: [
      {
        label: 'Raw milk temperature',
        material: 'raw milk',
        unit: '°C',
        sensorId: 'S-01',
        readings: [
          { at: T('10-21T05:45:00'), value: 33.5 },
          { at: T('10-21T06:00:00'), value: 24.0 },
          { at: T('10-21T06:15:00'), value: 16.2 },
          { at: T('10-21T06:30:00'), value: 10.8 },
          { at: T('10-21T06:45:00'), value: 7.1 },
          { at: T('10-21T07:00:00'), value: 5.0 },
          { at: T('10-21T07:15:00'), value: 4.0 },
        ],
      },
    ],
    checks: [{ name: 'Chilling target reached', observed: '4 °C at 07:15', rule: '≤ 4 °C (illustrative scenario target)', result: 'pass' }],
    links: { supplierLotId: IDS.farmLot, siloId: 'SILO-01' },
    simulated: true,
  },
  {
    eventId: 'evt-fac-intake-01',
    batchId: BATCH_ID,
    stageId: 'factory',
    hotspotId: 'ingredient-warehouse',
    type: 'ingredients_received',
    recordedAt: T('10-21T14:10:00'),
    source: 'Demo warehouse scale WS-2',
    quantities: {
      milkPowder: { value: 800, unit: 'kg' },
      fatBlend: { value: 160, unit: 'kg' },
      fdiPremix: { value: 40, unit: 'kg' },
      vitaminMineralPremix: { value: 12, unit: 'kg' },
    },
    links: { lotIds: LOTS.map((l) => l.lotId), supplierLotId: IDS.supplierLot },
    checks: [{ name: 'Delivery accepted', observed: 'Seals intact; labels match the purchase order', rule: 'Seals and labels must match the order (scenario rule)', result: 'pass' }],
    note: 'Each lot waits in quarantine until the lab releases it.',
    simulated: true,
  },
  {
    eventId: 'evt-fac-lab-01',
    batchId: BATCH_ID,
    stageId: 'factory',
    hotspotId: 'ingredient-warehouse',
    type: 'ingredients_tested',
    recordedAt: T('10-21T18:30:00'),
    source: 'Demo QC lab bench L-1',
    checks: [
      { name: 'Milk powder moisture', observed: '3.1 %', rule: '≤ 4.0 % (scenario rule)', result: 'pass' },
      { name: 'Microbiology screen', observed: 'Within limits', rule: 'Within the scenario limits', result: 'pass' },
      { name: 'Lot and label check', observed: '4 of 4 lots match', rule: 'Every lot must match its certificate (scenario rule)', result: 'pass' },
    ],
    links: { lotIds: LOTS.map((l) => l.lotId) },
    note: 'The lab released all four lots from quarantine.',
    simulated: true,
  },
  {
    eventId: 'evt-fac-blend-01',
    batchId: BATCH_ID,
    stageId: 'factory',
    hotspotId: 'mixing-station',
    type: 'blend_batch_started',
    recordedAt: T('10-22T06:00:00'),
    source: 'Demo mixing tank BT-2',
    quantities: { batchVolume: { value: 6000, unit: 'L' }, treatedWater: { value: 5100, unit: 'L' }, waterTemperature: { value: 45, unit: '°C' } },
    links: { lotIds: LOTS.map((l) => l.lotId) },
    checks: [{ name: 'Total solids vs demonstration recipe', observed: '17.6 %', rule: '17.0–18.5 % (demonstration recipe)', result: 'pass' }],
    note: 'The powder dissolves in warm treated water. Then the fat blend and the two premixes go in. Batch NTF-2026-889 begins here.',
    simulated: true,
  },
  {
    eventId: 'evt-fac-uht-01',
    batchId: BATCH_ID,
    stageId: 'factory',
    hotspotId: 'uht-unit',
    type: 'uht_treated',
    recordedAt: T('10-22T08:40:00'),
    source: 'Demo UHT unit HX-3, holding-tube sensor T-HX3',
    measurement: { material: 'blended product', value: 137, unit: '°C' },
    quantities: { holdTime: { value: 4, unit: 's' }, flow: { value: 5980, unit: 'L/h' }, homogenizerPressure: { value: 200, unit: 'bar' } },
    series: [
      {
        label: 'Holding-tube temperature',
        material: 'blended product',
        unit: '°C',
        sensorId: 'T-HX3',
        readings: [
          { at: T('10-22T08:00:00'), value: 137.3 },
          { at: T('10-22T08:10:00'), value: 137.2 },
          { at: T('10-22T08:20:00'), value: 137.2 },
          { at: T('10-22T08:30:00'), value: 137.1 },
          { at: T('10-22T08:40:00'), value: 137.0 },
        ],
      },
      {
        label: 'Product flow',
        material: 'blended product',
        unit: 'L/h',
        sensorId: 'F-HX3',
        readings: [
          { at: T('10-22T08:00:00'), value: 6020 },
          { at: T('10-22T08:10:00'), value: 6010 },
          { at: T('10-22T08:20:00'), value: 6000 },
          { at: T('10-22T08:30:00'), value: 5990 },
          { at: T('10-22T08:40:00'), value: 5980 },
        ],
      },
    ],
    checks: [{ name: 'Holding temperature', observed: '137.0 °C for 4 s', rule: '≥ 137 °C for 4 s (scenario process condition)', result: 'pass' }],
    note: 'The mix was homogenized at 200 bar, then heat-treated and cooled in a closed line. Homogenizer position depends on line design.',
    simulated: true,
  },
  {
    eventId: 'evt-fac-fill-01',
    batchId: BATCH_ID,
    stageId: 'factory',
    hotspotId: 'aseptic-filler',
    type: 'carton_filled',
    recordedAt: T('10-22T10:12:08'),
    source: 'Demo aseptic filler F-1',
    quantities: { fillVolume: { value: 180, unit: 'mL' } },
    dates: { manufacturedOn: MANUFACTURED_ON, bestBefore: BEST_BEFORE },
    links: { cartonId: IDS.carton, caseId: IDS.case },
    simulated: true,
  },
  {
    eventId: 'evt-fac-case-01',
    batchId: BATCH_ID,
    stageId: 'factory',
    hotspotId: 'aseptic-filler',
    type: 'case_packed',
    recordedAt: T('10-22T10:14:30'),
    source: 'Demo casing arm C-1',
    quantities: { cartonsInCase: { value: 48, unit: 'cartons' } },
    links: { caseId: IDS.case, cartonId: IDS.carton, cartonRange: { first: 'CTN-889-004193', last: 'CTN-889-004240', count: 48 } },
    simulated: true,
  },
  {
    eventId: 'evt-fac-store-01',
    batchId: BATCH_ID,
    stageId: 'factory',
    hotspotId: 'fg-warehouse',
    type: 'pallet_stored',
    recordedAt: T('10-22T11:05:00'),
    source: 'Demo warehouse management system (WMS) WH-1',
    quantities: { casesOnPallet: { value: 60, unit: 'cases' } },
    links: { caseId: IDS.case, shelfId: 'RACK-B04-2' },
    checks: [{ name: 'Pallet put away', observed: 'PAL-889-0012 in rack B04-2, on hold', rule: 'Every pallet needs a rack place and a hold status (scenario rule)', result: 'pass' }],
    note: 'Pallet PAL-889-0012 holds case CASE-889-0175. It stays on hold until the quality release.',
    simulated: true,
  },
  {
    eventId: 'evt-fac-release-01',
    batchId: BATCH_ID,
    stageId: 'factory',
    hotspotId: 'aseptic-filler',
    type: 'batch_released',
    recordedAt: T('10-24T09:00:00'),
    source: 'Demo QA release (independent of line sensors)',
    links: { caseIds: [...IDS.batchCases] },
    checks: [
      { name: 'Incubated samples', observed: '0 defects in 12 samples', rule: '0 defects (scenario rule)', result: 'pass' },
      { name: 'Seal integrity', observed: '12 of 12 sealed', rule: 'All samples sealed (scenario rule)', result: 'pass' },
    ],
    note: 'Quality release is recorded independently of the fouling estimate.',
    simulated: true,
  },
  {
    eventId: 'evt-dc-dock-01',
    batchId: BATCH_ID,
    stageId: 'depot',
    hotspotId: 'rfid-dock-gate',
    type: 'case_dispatched',
    recordedAt: T('10-25T06:20:12'),
    source: 'Demo RFID dock portal P-4',
    links: {
      epc: IDS.epc,
      caseId: IDS.case,
      dockId: 'DOCK-04',
      shipmentId: IDS.shipment,
      destination: IDS.store,
      shipmentCaseIds: ['CASE-889-0175', 'CASE-889-0176', IDS.otherBatchCase],
    },
    checks: [{ name: 'Case matches factory record', observed: 'CASE-889-0175 packed 22 Oct', rule: 'Case must have a case_packed event', result: 'pass' }],
    simulated: true,
  },
  {
    eventId: 'evt-dc-van-depart-01',
    batchId: BATCH_ID,
    stageId: 'depot',
    hotspotId: 'delivery-van',
    type: 'van_departed',
    recordedAt: T('10-25T06:35:00'),
    source: 'Demo van telematics V-12',
    links: { shipmentId: IDS.shipment, vehicleId: 'VAN-51D-1206', routeLeg: 'DC Thủ Đức → Store ST-0716' },
    simulated: true,
  },
  {
    eventId: 'evt-van-arrive-01',
    batchId: BATCH_ID,
    stageId: 'depot',
    hotspotId: 'delivery-van',
    type: 'van_arrived',
    recordedAt: T('10-25T09:05:00'),
    source: 'Demo cargo sensor CS-12',
    quantities: { distance: { value: 21.4, unit: 'km' } },
    series: [
      {
        label: 'Cargo-area air temperature',
        material: 'air in the cargo area',
        unit: '°C',
        sensorId: 'CS-12',
        readings: [
          { at: T('10-25T06:35:00'), value: 24.5 },
          { at: T('10-25T07:00:00'), value: 25.2 },
          { at: T('10-25T07:25:00'), value: 26.1 },
          { at: T('10-25T07:50:00'), value: 27.4 },
          { at: T('10-25T08:15:00'), value: 26.8 },
          { at: T('10-25T08:40:00'), value: 26.2 },
          { at: T('10-25T09:05:00'), value: 26.0 },
        ],
      },
    ],
    links: { shipmentId: IDS.shipment, vehicleId: 'VAN-51D-1206', routeLeg: 'DC Thủ Đức → Store ST-0716' },
    checks: [
      {
        name: 'Cargo air temperature',
        observed: 'Highest reading 27.4 °C',
        rule: 'Flag above 35 °C for 30 min (scenario rule, not a product requirement)',
        result: 'pass',
      },
    ],
    note: 'The sensor measures air in the cargo area, not the product. The chart covers the route leg, 06:35–09:05 on 25 Oct.',
    simulated: true,
  },
  {
    eventId: 'evt-store-receive-01',
    batchId: BATCH_ID,
    stageId: 'store',
    hotspotId: 'receiving-scanner',
    type: 'store_received',
    recordedAt: T('10-25T09:20:00'),
    source: 'Demo handheld scanner H-3',
    links: {
      shipmentId: IDS.shipment,
      caseIds: ['CASE-889-0175', 'CASE-889-0176', IDS.otherBatchCase],
      caseId: IDS.case,
      dispatchEventId: 'evt-dc-dock-01',
    },
    checks: [
      { name: 'Case matches dispatch record', observed: 'CASE-889-0175 found in SHP-261025-031', rule: 'Every received case must appear in the dispatch record', result: 'pass' },
    ],
    simulated: true,
  },
  {
    eventId: 'evt-store-shelf-01',
    batchId: BATCH_ID,
    stageId: 'store',
    hotspotId: 'smart-shelf',
    type: 'shelf_stocked',
    recordedAt: T('10-25T10:05:00'),
    source: 'Demo smart-shelf sensor SS-2',
    quantities: { stockOnHand: { value: 22, unit: 'cartons' } },
    dates: { bestBefore: BEST_BEFORE },
    links: { caseId: IDS.case, shelfId: 'SHELF-A2' },
    checks: [
      {
        name: 'Handling check',
        observed: 'Highest cargo air reading 27.4 °C; no flag',
        rule: 'Derived from the van readings with the scenario rule: flag above 35 °C for 30 min',
        result: 'pass',
      },
    ],
    simulated: true,
  },
  {
    eventId: 'evt-consumer-scan-01',
    batchId: BATCH_ID,
    stageId: 'consumer',
    hotspotId: 'carton-qr',
    type: 'carton_scanned',
    recordedAt: T('10-26T17:30:00'),
    source: 'Simulated QR scan (no phone camera needed)',
    links: { cartonId: IDS.carton, packageId: IDS.packageId },
    simulated: true,
  },
  {
    eventId: 'evt-consumer-view-01',
    batchId: BATCH_ID,
    stageId: 'consumer',
    hotspotId: 'shopper-phone',
    type: 'provenance_viewed',
    recordedAt: T('10-26T17:30:04'),
    source: 'Demo consumer web view',
    links: { scanEventId: 'evt-consumer-scan-01', cartonId: IDS.carton },
    simulated: true,
  },
];

/** Shopper-facing sentence for each event. The payload tab shows the event behind it. */
export const CONSUMER_TEXT: Record<string, string> = {
  'evt-farm-collect-01': 'Nutifood’s NutiMilk farm collected fresh milk (not used in this carton).',
  'evt-farm-chill-01': 'The farm chilled its fresh milk (not used in this carton).',
  'evt-fac-intake-01': 'Your drink’s ingredients arrived at the factory: milk powder, a fat blend and two nutrient premixes.',
  'evt-fac-lab-01': 'A factory lab tested every ingredient lot before use.',
  'evt-fac-blend-01': 'The ingredients were mixed with treated water to start batch NTF-2026-889.',
  'evt-fac-uht-01': 'Your drink was heat-treated (UHT) in a closed line.',
  'evt-fac-fill-01': 'Your carton was filled, sealed and coded on 22 Oct 2026.',
  'evt-fac-case-01': 'Your carton was packed into case CASE-889-0175 with 47 others.',
  'evt-fac-store-01': 'Your carton’s case was stored in the factory’s warehouse, on hold.',
  'evt-fac-release-01': 'The batch passed its quality release.',
  'evt-dc-dock-01': 'Your carton’s case left the distribution centre.',
  'evt-dc-van-depart-01': 'A delivery van set off for your store.',
  'evt-van-arrive-01': 'The van reached your store after a 21 km trip.',
  'evt-store-receive-01': 'Your store received the case.',
  'evt-store-shelf-01': 'Your carton was placed on the shelf.',
  'evt-consumer-scan-01': 'You scanned the carton. It matches batch NTF-2026-889.',
  'evt-consumer-view-01': 'Your phone showed this journey.',
};

/** Presentation offsets in seconds at 1×. About one minute for the whole journey. */
export const SCHEDULE: ScheduleEntry[] = [
  { eventId: 'evt-farm-collect-01', atSec: 0 },
  { eventId: 'evt-farm-chill-01', atSec: 0 },
  { eventId: 'evt-fac-intake-01', atSec: 12 },
  { eventId: 'evt-fac-lab-01', atSec: 15 },
  { eventId: 'evt-fac-blend-01', atSec: 19 },
  { eventId: 'evt-fac-uht-01', atSec: 24 },
  { eventId: 'evt-fac-fill-01', atSec: 29 },
  { eventId: 'evt-fac-case-01', atSec: 32 },
  { eventId: 'evt-fac-store-01', atSec: 33.5 },
  { eventId: 'evt-fac-release-01', atSec: 35 },
  { eventId: 'evt-dc-dock-01', atSec: 43 },
  { eventId: 'evt-dc-van-depart-01', atSec: 45 },
  { eventId: 'evt-van-arrive-01', atSec: 53 },
  { eventId: 'evt-store-receive-01', atSec: 56 },
  { eventId: 'evt-store-shelf-01', atSec: 59 },
  { eventId: 'evt-consumer-scan-01', atSec: 63 },
  { eventId: 'evt-consumer-view-01', atSec: 64 },
];

/** Recorded before the first frame, so the first click has something to inspect. */
export const SEEDED_EVENT_IDS = SCHEDULE.filter((s) => s.atSec === 0).map((s) => s.eventId);
export const SHELF_EVENT_ID = 'evt-store-shelf-01';
export const SCAN_EVENT_IDS = ['evt-consumer-scan-01', 'evt-consumer-view-01'];
export const JOURNEY_END_SEC = SCHEDULE[SCHEDULE.length - 1].atSec;

export const eventById = (id: string) => EVENTS.find((e) => e.eventId === id);
export const hotspotById = (id: string) => HOTSPOTS.find((h) => h.id === id);
export const stageById = (id: string) => STAGES.find((s) => s.id === id);
