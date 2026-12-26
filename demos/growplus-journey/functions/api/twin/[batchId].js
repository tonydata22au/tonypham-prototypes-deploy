// Built from src/functions/twin.ts by npm run build:functions. Do not edit.

// src/data/fixture.ts
var BATCH_ID = "NTF-2026-889";
var OTHER_BATCH_ID = "NTF-2026-887";
var FARM_BATCH_ID = "NUTIMILK-261021";
var PRODUCT = {
  name: "Nutifood GrowPLUS+ Red original",
  format: "180 mL ready-to-drink carton",
  short: "GrowPLUS+ Red \xB7 Original \xB7 180\xA0mL",
  // Source: SOURCES.product (label states 8 months from the manufacturing date).
  shelfLifeMonths: 8,
  // Source: SOURCES.product, per 180 mL original carton.
  nutrition: [
    { label: "Energy", value: 162, unit: "kcal" },
    { label: "Protein", value: 5.9, unit: "g" },
    { label: "Fat", value: 7, unit: "g" },
    { label: "Total sugars", value: 13.5, unit: "g" },
    { label: "Calcium", value: 205, unit: "mg" }
  ],
  rankingNote: "Nutifood reports a revenue ranking for GrowPLUS+. The ranking compares brands sold in two Vietnamese segments: children\u2019s powdered milk and ready-to-drink powdered milk. Among brands sold in both segments, GrowPLUS+ led on revenue in stated periods up to December 2023. The ranking leaves out MM Mega Market Vietnam. The ranking covers the whole GrowPLUS+ brand family. This 180 mL carton is one representative product."
};
var IDS = {
  supplierLot: "LOT-MPW-2610-07",
  // the milk powder lot: the main dairy ingredient of this batch
  farmLot: "NM-261021-A",
  // NutiMilk fresh-milk lot: Nutifood's farm, not an ingredient of this carton
  rfidTag: "RFID-CV-0412",
  carton: "CTN-889-004217",
  case: "CASE-889-0175",
  pallet: "PAL-889-0012",
  batchCases: ["CASE-889-0174", "CASE-889-0175", "CASE-889-0176"],
  shipment: "SHP-261025-031",
  otherBatchCase: "CASE-887-0412",
  // 0614141 is the GS1 example company prefix, so this EPC cannot collide with a real one.
  epc: "urn:epc:id:sscc:0614141.1889000175",
  store: "Store ST-0716 (illustrative)",
  packageId: "https://trace.example.com/c/CTN-889-004217"
};
var MANUFACTURED_ON = "2026-10-22";
var BEST_BEFORE = "2027-06-22";
var LOTS = [
  // Nutifood names these nutrients on the GrowPLUS+ Red page. Lot numbers, suppliers and amounts are simulated.
  { lotId: "LOT-MPW-2610-07", material: "Milk powder", supplier: "Illustrative dairy-ingredient supplier", origin: "Simulated" },
  { lotId: "LOT-FAT-2609-14", material: "Fat blend including MCT", supplier: "Illustrative ingredient supplier A", origin: "Simulated" },
  { lotId: "LOT-FDI-2610-02", material: "FDI premix: 2\u2032-FL HMO, FOS and inulin", supplier: "Illustrative ingredient supplier B", origin: "Simulated" },
  { lotId: "LOT-VMX-2610-05", material: "Vitamin and mineral premix (iron, zinc, calcium, vitamin D3)", supplier: "Illustrative ingredient supplier C", origin: "Simulated" }
];
var HOTSPOTS = [
  {
    id: "milking-station",
    stageId: "farm",
    name: "Automated milking station",
    modelled: "Cows, a cow barn, a milking robot, a collection pipe and a tagged collection tank.",
    explanation: "This is Nutifood\u2019s NutiMilk 6S dairy farm in Mang Yang, Gia Lai. A robot milks the cows. The milk then flows down a pipe into a tagged collection tank. This fresh milk goes to Nutifood\u2019s NutiMilk products. It is not an ingredient of this GrowPLUS+ carton.",
    question: "Where does Nutifood\u2019s fresh milk come from?",
    awaiting: "No milk collected yet."
  },
  {
    id: "raw-milk-silo",
    stageId: "farm",
    name: "Raw milk chilling silo",
    modelled: "A tall steel tank with a cooling jacket, a temperature sensor, an outlet valve and a hose to the tanker.",
    explanation: "Fresh milk from the robot goes into the silo. The silo cools the milk to 4 \xB0C. A tanker then takes the cold milk to a Nutifood fresh-milk factory. GrowPLUS+ ready-to-drink does not use this milk. GrowPLUS+ ready-to-drink is made from milk powder.",
    question: "How is fresh milk kept cold before it leaves the farm?",
    awaiting: "No temperature reading yet."
  },
  {
    id: "ingredient-warehouse",
    stageId: "factory",
    name: "Ingredient warehouse",
    modelled: "Pallets of 25 kg powder bags, a weighing scale, a quarantine area, a sampling bench and a forklift.",
    explanation: "GrowPLUS+ ready-to-drink starts as dry ingredients. A truck delivers milk powder, a fat blend and two nutrient premixes. The warehouse weighs each lot and keeps it in quarantine. The lab tests a sample from every lot. Only released lots can go to mixing.",
    question: "Which ingredient lots went into this batch, and were they checked first?",
    awaiting: "The ingredients have not arrived yet."
  },
  {
    id: "mixing-station",
    stageId: "factory",
    name: "Mixing station",
    modelled: "A bag-tipping hopper, treated-water tanks and a stirred mixing tank.",
    explanation: "Workers tip the powder bags into a hopper. The powder falls into warm treated water and dissolves. Then the fat blend and the nutrient premixes go in. This mix starts batch NTF-2026-889. A check compares the solids in the mix with the recipe.",
    question: "Was the mix made from the right lots and the right recipe?",
    awaiting: "Mixing has not started yet."
  },
  {
    id: "uht-unit",
    stageId: "factory",
    name: "UHT treatment unit",
    modelled: "A homogenizer, a plate heat exchanger, a holding tube and an aseptic buffer tank.",
    explanation: "First, the homogenizer breaks the fat into tiny droplets. Then the mix is heated to 137 \xB0C for 4 seconds and cooled. These steps happen inside closed pipes. UHT means ultra-high temperature.",
    question: "Was the batch heated properly?",
    awaiting: "The batch has not been heated yet."
  },
  {
    id: "aseptic-filler",
    stageId: "factory",
    name: "Aseptic filling line",
    modelled: "Cartons move under a filling head, get sealed and receive a straw; then a robot arm packs them into a case.",
    explanation: "A machine fills each carton without letting germs in. The machine then seals the carton and prints a code on it. Next, a straw is glued onto the carton. A robot arm then packs 48 cartons into each case. Later, a separate quality check releases the batch.",
    question: "Which case is this carton in, and did the batch pass its check?",
    awaiting: "No cartons filled yet."
  },
  {
    id: "fg-warehouse",
    stageId: "factory",
    name: "Finished-goods warehouse",
    modelled: "Pallet racks of finished cases, a forklift and a warehouse computer next to the factory.",
    explanation: "Full cases go onto pallets. A forklift moves each pallet into a rack in the warehouse. The warehouse system records the pallet, its cases and its rack place. The pallet stays on hold until the quality release. Then a truck takes it to the distribution centre.",
    question: "Where is this case stored, and can it ship yet?",
    awaiting: "No pallet stored yet."
  },
  {
    id: "rfid-dock-gate",
    stageId: "depot",
    name: "RFID dock gate",
    modelled: "A conveyor belt carries cases through a gate with radio antennas at the loading dock.",
    explanation: "At the warehouse, each case rides a belt through a gate. The gate reads the radio tag on the case automatically. The gate then records the delivery and the store for that case.",
    question: "Did the case from the factory leave on this delivery?",
    awaiting: "The case has not left the warehouse yet."
  },
  {
    id: "delivery-van",
    stageId: "depot",
    name: "Delivery van",
    modelled: "A refrigerated van carrying the cases from the warehouse to the store.",
    explanation: "The van has a sensor in its cargo area. During the trip, the sensor records the air temperature. The sensor measures the air, not the milk itself.",
    question: "What was the trip like, and when did the van arrive?",
    awaiting: "The van has not left yet."
  },
  {
    id: "receiving-scanner",
    stageId: "store",
    name: "Store receiving scanner",
    modelled: "Crates, a receiving counter and a handheld scanner by the delivery door.",
    explanation: "The van arrives at the store. A store worker scans each case. The system then checks each case against the list of cases that left the warehouse.",
    question: "Did the store get the same case that left the warehouse?",
    awaiting: "Nothing delivered yet."
  },
  {
    id: "smart-shelf",
    stageId: "store",
    name: "Smart shelf",
    modelled: "A shelf of the same cartons, with a shelf label and a stock sensor.",
    explanation: "A sensor on the shelf counts the cartons. The shelf label shows the best-before date. A handling check uses the van\u2019s temperature readings. The check confirms that the cartons were handled well.",
    question: "Are these cartons in date and handled well?",
    awaiting: "Not on the shelf yet."
  },
  {
    id: "carton-qr",
    stageId: "consumer",
    name: "Carton QR",
    modelled: "A shopper holding a carton with a QR code.",
    explanation: "Every carton has a QR code. A shopper scans the code with a phone. The scan finds this carton\u2019s record in batch NTF-2026-889.",
    question: "Which batch is this carton from?",
    awaiting: "You can scan once the carton is in the store."
  },
  {
    id: "shopper-phone",
    stageId: "consumer",
    name: "Shopper\u2019s phone",
    modelled: "A phone held next to the carton.",
    explanation: "The shopper scans the carton. The phone then shows where the milk came from and the steps of its journey. The phone also shows the nutrition and the best-before date.",
    question: "What does the shopper see after scanning?",
    awaiting: "Waiting for a scan."
  }
];
var T = (dayTime) => `2026-${dayTime}+07:00`;
var EVENTS = [
  {
    eventId: "evt-farm-collect-01",
    batchId: FARM_BATCH_ID,
    stageId: "farm",
    hotspotId: "milking-station",
    type: "raw_milk_collected",
    recordedAt: T("10-21T05:40:00"),
    source: "Demo milking station M-02",
    quantities: { volume: { value: 1820, unit: "L" } },
    links: { supplierLotId: IDS.farmLot, rfidTag: IDS.rfidTag, vesselId: "CV-0412" },
    note: "A fresh-milk lot is created at collection, and the collection tank gets an RFID tag. This milk goes to Nutifood\u2019s NutiMilk products, not to this GrowPLUS+ carton.",
    simulated: true
  },
  {
    eventId: "evt-farm-chill-01",
    batchId: FARM_BATCH_ID,
    stageId: "farm",
    hotspotId: "raw-milk-silo",
    type: "raw_milk_chilled",
    recordedAt: T("10-21T07:15:00"),
    source: "Demo silo sensor S-01",
    measurement: { material: "raw milk", value: 4, unit: "\xB0C" },
    series: [
      {
        label: "Raw milk temperature",
        material: "raw milk",
        unit: "\xB0C",
        sensorId: "S-01",
        readings: [
          { at: T("10-21T05:45:00"), value: 33.5 },
          { at: T("10-21T06:00:00"), value: 24 },
          { at: T("10-21T06:15:00"), value: 16.2 },
          { at: T("10-21T06:30:00"), value: 10.8 },
          { at: T("10-21T06:45:00"), value: 7.1 },
          { at: T("10-21T07:00:00"), value: 5 },
          { at: T("10-21T07:15:00"), value: 4 }
        ]
      }
    ],
    checks: [{ name: "Chilling target reached", observed: "4 \xB0C at 07:15", rule: "\u2264 4 \xB0C (illustrative scenario target)", result: "pass" }],
    links: { supplierLotId: IDS.farmLot, siloId: "SILO-01" },
    simulated: true
  },
  {
    eventId: "evt-fac-intake-01",
    batchId: BATCH_ID,
    stageId: "factory",
    hotspotId: "ingredient-warehouse",
    type: "ingredients_received",
    recordedAt: T("10-21T14:10:00"),
    source: "Demo warehouse scale WS-2",
    quantities: {
      milkPowder: { value: 800, unit: "kg" },
      fatBlend: { value: 160, unit: "kg" },
      fdiPremix: { value: 40, unit: "kg" },
      vitaminMineralPremix: { value: 12, unit: "kg" }
    },
    links: { lotIds: LOTS.map((l) => l.lotId), supplierLotId: IDS.supplierLot },
    checks: [{ name: "Delivery accepted", observed: "Seals intact; labels match the purchase order", rule: "Seals and labels must match the order (scenario rule)", result: "pass" }],
    note: "Each lot waits in quarantine until the lab releases it.",
    simulated: true
  },
  {
    eventId: "evt-fac-lab-01",
    batchId: BATCH_ID,
    stageId: "factory",
    hotspotId: "ingredient-warehouse",
    type: "ingredients_tested",
    recordedAt: T("10-21T18:30:00"),
    source: "Demo QC lab bench L-1",
    checks: [
      { name: "Milk powder moisture", observed: "3.1 %", rule: "\u2264 4.0 % (scenario rule)", result: "pass" },
      { name: "Microbiology screen", observed: "Within limits", rule: "Within the scenario limits", result: "pass" },
      { name: "Lot and label check", observed: "4 of 4 lots match", rule: "Every lot must match its certificate (scenario rule)", result: "pass" }
    ],
    links: { lotIds: LOTS.map((l) => l.lotId) },
    note: "The lab released all four lots from quarantine.",
    simulated: true
  },
  {
    eventId: "evt-fac-blend-01",
    batchId: BATCH_ID,
    stageId: "factory",
    hotspotId: "mixing-station",
    type: "blend_batch_started",
    recordedAt: T("10-22T06:00:00"),
    source: "Demo mixing tank BT-2",
    quantities: { batchVolume: { value: 6e3, unit: "L" }, treatedWater: { value: 5100, unit: "L" }, waterTemperature: { value: 45, unit: "\xB0C" } },
    links: { lotIds: LOTS.map((l) => l.lotId) },
    checks: [{ name: "Total solids vs demonstration recipe", observed: "17.6 %", rule: "17.0\u201318.5 % (demonstration recipe)", result: "pass" }],
    note: "The powder dissolves in warm treated water. Then the fat blend and the two premixes go in. Batch NTF-2026-889 begins here.",
    simulated: true
  },
  {
    eventId: "evt-fac-uht-01",
    batchId: BATCH_ID,
    stageId: "factory",
    hotspotId: "uht-unit",
    type: "uht_treated",
    recordedAt: T("10-22T08:40:00"),
    source: "Demo UHT unit HX-3, holding-tube sensor T-HX3",
    measurement: { material: "blended product", value: 137, unit: "\xB0C" },
    quantities: { holdTime: { value: 4, unit: "s" }, flow: { value: 5980, unit: "L/h" }, homogenizerPressure: { value: 200, unit: "bar" } },
    series: [
      {
        label: "Holding-tube temperature",
        material: "blended product",
        unit: "\xB0C",
        sensorId: "T-HX3",
        readings: [
          { at: T("10-22T08:00:00"), value: 137.3 },
          { at: T("10-22T08:10:00"), value: 137.2 },
          { at: T("10-22T08:20:00"), value: 137.2 },
          { at: T("10-22T08:30:00"), value: 137.1 },
          { at: T("10-22T08:40:00"), value: 137 }
        ]
      },
      {
        label: "Product flow",
        material: "blended product",
        unit: "L/h",
        sensorId: "F-HX3",
        readings: [
          { at: T("10-22T08:00:00"), value: 6020 },
          { at: T("10-22T08:10:00"), value: 6010 },
          { at: T("10-22T08:20:00"), value: 6e3 },
          { at: T("10-22T08:30:00"), value: 5990 },
          { at: T("10-22T08:40:00"), value: 5980 }
        ]
      }
    ],
    checks: [{ name: "Holding temperature", observed: "137.0 \xB0C for 4 s", rule: "\u2265 137 \xB0C for 4 s (scenario process condition)", result: "pass" }],
    note: "The mix was homogenized at 200 bar, then heat-treated and cooled in a closed line. Homogenizer position depends on line design.",
    simulated: true
  },
  {
    eventId: "evt-fac-fill-01",
    batchId: BATCH_ID,
    stageId: "factory",
    hotspotId: "aseptic-filler",
    type: "carton_filled",
    recordedAt: T("10-22T10:12:08"),
    source: "Demo aseptic filler F-1",
    quantities: { fillVolume: { value: 180, unit: "mL" } },
    dates: { manufacturedOn: MANUFACTURED_ON, bestBefore: BEST_BEFORE },
    links: { cartonId: IDS.carton, caseId: IDS.case },
    simulated: true
  },
  {
    eventId: "evt-fac-case-01",
    batchId: BATCH_ID,
    stageId: "factory",
    hotspotId: "aseptic-filler",
    type: "case_packed",
    recordedAt: T("10-22T10:14:30"),
    source: "Demo casing arm C-1",
    quantities: { cartonsInCase: { value: 48, unit: "cartons" } },
    links: { caseId: IDS.case, cartonId: IDS.carton, cartonRange: { first: "CTN-889-004193", last: "CTN-889-004240", count: 48 } },
    simulated: true
  },
  {
    eventId: "evt-fac-store-01",
    batchId: BATCH_ID,
    stageId: "factory",
    hotspotId: "fg-warehouse",
    type: "pallet_stored",
    recordedAt: T("10-22T11:05:00"),
    source: "Demo warehouse management system (WMS) WH-1",
    quantities: { casesOnPallet: { value: 60, unit: "cases" } },
    links: { caseId: IDS.case, shelfId: "RACK-B04-2" },
    checks: [{ name: "Pallet put away", observed: "PAL-889-0012 in rack B04-2, on hold", rule: "Every pallet needs a rack place and a hold status (scenario rule)", result: "pass" }],
    note: "Pallet PAL-889-0012 holds case CASE-889-0175. It stays on hold until the quality release.",
    simulated: true
  },
  {
    eventId: "evt-fac-release-01",
    batchId: BATCH_ID,
    stageId: "factory",
    hotspotId: "aseptic-filler",
    type: "batch_released",
    recordedAt: T("10-24T09:00:00"),
    source: "Demo QA release (independent of line sensors)",
    links: { caseIds: [...IDS.batchCases] },
    checks: [
      { name: "Incubated samples", observed: "0 defects in 12 samples", rule: "0 defects (scenario rule)", result: "pass" },
      { name: "Seal integrity", observed: "12 of 12 sealed", rule: "All samples sealed (scenario rule)", result: "pass" }
    ],
    note: "Quality release is recorded independently of the fouling estimate.",
    simulated: true
  },
  {
    eventId: "evt-dc-dock-01",
    batchId: BATCH_ID,
    stageId: "depot",
    hotspotId: "rfid-dock-gate",
    type: "case_dispatched",
    recordedAt: T("10-25T06:20:12"),
    source: "Demo RFID dock portal P-4",
    links: {
      epc: IDS.epc,
      caseId: IDS.case,
      dockId: "DOCK-04",
      shipmentId: IDS.shipment,
      destination: IDS.store,
      shipmentCaseIds: ["CASE-889-0175", "CASE-889-0176", IDS.otherBatchCase]
    },
    checks: [{ name: "Case matches factory record", observed: "CASE-889-0175 packed 22 Oct", rule: "Case must have a case_packed event", result: "pass" }],
    simulated: true
  },
  {
    eventId: "evt-dc-van-depart-01",
    batchId: BATCH_ID,
    stageId: "depot",
    hotspotId: "delivery-van",
    type: "van_departed",
    recordedAt: T("10-25T06:35:00"),
    source: "Demo van telematics V-12",
    links: { shipmentId: IDS.shipment, vehicleId: "VAN-51D-1206", routeLeg: "DC Th\u1EE7 \u0110\u1EE9c \u2192 Store ST-0716" },
    simulated: true
  },
  {
    eventId: "evt-van-arrive-01",
    batchId: BATCH_ID,
    stageId: "depot",
    hotspotId: "delivery-van",
    type: "van_arrived",
    recordedAt: T("10-25T09:05:00"),
    source: "Demo cargo sensor CS-12",
    quantities: { distance: { value: 21.4, unit: "km" } },
    series: [
      {
        label: "Cargo-area air temperature",
        material: "air in the cargo area",
        unit: "\xB0C",
        sensorId: "CS-12",
        readings: [
          { at: T("10-25T06:35:00"), value: 24.5 },
          { at: T("10-25T07:00:00"), value: 25.2 },
          { at: T("10-25T07:25:00"), value: 26.1 },
          { at: T("10-25T07:50:00"), value: 27.4 },
          { at: T("10-25T08:15:00"), value: 26.8 },
          { at: T("10-25T08:40:00"), value: 26.2 },
          { at: T("10-25T09:05:00"), value: 26 }
        ]
      }
    ],
    links: { shipmentId: IDS.shipment, vehicleId: "VAN-51D-1206", routeLeg: "DC Th\u1EE7 \u0110\u1EE9c \u2192 Store ST-0716" },
    checks: [
      {
        name: "Cargo air temperature",
        observed: "Highest reading 27.4 \xB0C",
        rule: "Flag above 35 \xB0C for 30 min (scenario rule, not a product requirement)",
        result: "pass"
      }
    ],
    note: "The sensor measures air in the cargo area, not the product. The chart covers the route leg, 06:35\u201309:05 on 25 Oct.",
    simulated: true
  },
  {
    eventId: "evt-store-receive-01",
    batchId: BATCH_ID,
    stageId: "store",
    hotspotId: "receiving-scanner",
    type: "store_received",
    recordedAt: T("10-25T09:20:00"),
    source: "Demo handheld scanner H-3",
    links: {
      shipmentId: IDS.shipment,
      caseIds: ["CASE-889-0175", "CASE-889-0176", IDS.otherBatchCase],
      caseId: IDS.case,
      dispatchEventId: "evt-dc-dock-01"
    },
    checks: [
      { name: "Case matches dispatch record", observed: "CASE-889-0175 found in SHP-261025-031", rule: "Every received case must appear in the dispatch record", result: "pass" }
    ],
    simulated: true
  },
  {
    eventId: "evt-store-shelf-01",
    batchId: BATCH_ID,
    stageId: "store",
    hotspotId: "smart-shelf",
    type: "shelf_stocked",
    recordedAt: T("10-25T10:05:00"),
    source: "Demo smart-shelf sensor SS-2",
    quantities: { stockOnHand: { value: 22, unit: "cartons" } },
    dates: { bestBefore: BEST_BEFORE },
    links: { caseId: IDS.case, shelfId: "SHELF-A2" },
    checks: [
      {
        name: "Handling check",
        observed: "Highest cargo air reading 27.4 \xB0C; no flag",
        rule: "Derived from the van readings with the scenario rule: flag above 35 \xB0C for 30 min",
        result: "pass"
      }
    ],
    simulated: true
  },
  {
    eventId: "evt-consumer-scan-01",
    batchId: BATCH_ID,
    stageId: "consumer",
    hotspotId: "carton-qr",
    type: "carton_scanned",
    recordedAt: T("10-26T17:30:00"),
    source: "Simulated QR scan (no phone camera needed)",
    links: { cartonId: IDS.carton, packageId: IDS.packageId },
    simulated: true
  },
  {
    eventId: "evt-consumer-view-01",
    batchId: BATCH_ID,
    stageId: "consumer",
    hotspotId: "shopper-phone",
    type: "provenance_viewed",
    recordedAt: T("10-26T17:30:04"),
    source: "Demo consumer web view",
    links: { scanEventId: "evt-consumer-scan-01", cartonId: IDS.carton },
    simulated: true
  }
];
var SCHEDULE = [
  { eventId: "evt-farm-collect-01", atSec: 0 },
  { eventId: "evt-farm-chill-01", atSec: 0 },
  { eventId: "evt-fac-intake-01", atSec: 12 },
  { eventId: "evt-fac-lab-01", atSec: 15 },
  { eventId: "evt-fac-blend-01", atSec: 19 },
  { eventId: "evt-fac-uht-01", atSec: 24 },
  { eventId: "evt-fac-fill-01", atSec: 29 },
  { eventId: "evt-fac-case-01", atSec: 32 },
  { eventId: "evt-fac-store-01", atSec: 33.5 },
  { eventId: "evt-fac-release-01", atSec: 35 },
  { eventId: "evt-dc-dock-01", atSec: 43 },
  { eventId: "evt-dc-van-depart-01", atSec: 45 },
  { eventId: "evt-van-arrive-01", atSec: 53 },
  { eventId: "evt-store-receive-01", atSec: 56 },
  { eventId: "evt-store-shelf-01", atSec: 59 },
  { eventId: "evt-consumer-scan-01", atSec: 63 },
  { eventId: "evt-consumer-view-01", atSec: 64 }
];
var SEEDED_EVENT_IDS = SCHEDULE.filter((s) => s.atSec === 0).map((s) => s.eventId);
var JOURNEY_END_SEC = SCHEDULE[SCHEDULE.length - 1].atSec;

// src/data/types.ts
var EVENT_TYPES = [
  "raw_milk_collected",
  "raw_milk_chilled",
  "ingredients_received",
  "ingredients_tested",
  "blend_batch_started",
  "uht_treated",
  "carton_filled",
  "case_packed",
  "pallet_stored",
  "batch_released",
  "case_dispatched",
  "van_departed",
  "van_arrived",
  "store_received",
  "shelf_stocked",
  "carton_scanned",
  "provenance_viewed"
];

// src/api/twinApi.ts
var KNOWN_BATCHES = [BATCH_ID, OTHER_BATCH_ID];
var MAX_BODY_BYTES = 64 * 1024;
var FIELDS = /* @__PURE__ */ new Set([
  "eventId",
  "batchId",
  "stageId",
  "hotspotId",
  "type",
  "recordedAt",
  "source",
  "measurement",
  "quantities",
  "dates",
  "links",
  "checks",
  "series",
  "note",
  "simulated"
]);
var ISO_TIME = /^\d{4}-\d\d-\d\dT\d\d:\d\d(:\d\d(\.\d+)?)?(Z|[+-]\d\d:\d\d)$/;
var isObj = (v) => typeof v === "object" && v !== null && !Array.isArray(v);
var isQty = (q) => isObj(q) && typeof q.value === "number" && Number.isFinite(q.value) && typeof q.unit === "string" && q.unit !== "";
function validateEvent(x, batchId) {
  if (!isObj(x)) return ["The body must be one JSON object."];
  const issues = [];
  for (const k of Object.keys(x)) if (!FIELDS.has(k)) issues.push(`${k}: not a field of a traceability event.`);
  if (typeof x.eventId !== "string" || !/^[A-Za-z0-9][A-Za-z0-9._-]{2,79}$/.test(x.eventId))
    issues.push("eventId: use 3 to 80 letters, digits, dots, dashes or underscores.");
  if (x.batchId !== batchId) issues.push(`batchId: must be ${batchId}, the batch in the address.`);
  if (!EVENT_TYPES.includes(x.type)) issues.push("type: not a known event type.");
  const h = HOTSPOTS.find((s) => s.id === x.hotspotId);
  if (!h) issues.push("hotspotId: not a known checkpoint.");
  else if (x.stageId !== h.stageId) issues.push(`stageId: checkpoint ${h.id} belongs to stage ${h.stageId}.`);
  if (typeof x.recordedAt !== "string" || !ISO_TIME.test(x.recordedAt) || Number.isNaN(Date.parse(x.recordedAt)))
    issues.push("recordedAt: use an ISO 8601 time with a time zone, such as 2026-10-22T09:30:00+07:00.");
  if (typeof x.source !== "string" || !x.source.trim()) issues.push("source: name the device or system that recorded the event.");
  if (x.simulated !== true) issues.push("simulated: must be true in this demo.");
  if (x.measurement !== void 0 && !(isQty(x.measurement) && typeof x.measurement.material === "string"))
    issues.push("measurement: needs a number, a unit and a material.");
  if (x.quantities !== void 0 && !(isObj(x.quantities) && Object.values(x.quantities).every(isQty)))
    issues.push("quantities: every quantity needs a number and a unit.");
  for (const k of ["links", "dates"]) if (x[k] !== void 0 && !isObj(x[k])) issues.push(`${k}: must be an object.`);
  for (const k of ["checks", "series"]) if (x[k] !== void 0 && !Array.isArray(x[k])) issues.push(`${k}: must be a list.`);
  if (x.note !== void 0 && typeof x.note !== "string") issues.push("note: must be text.");
  return issues;
}
function canonicalJson(v) {
  if (Array.isArray(v)) return `[${v.map(canonicalJson).join(",")}]`;
  if (isObj(v))
    return `{${Object.keys(v).filter((k) => v[k] !== void 0).sort().map((k) => `${JSON.stringify(k)}:${canonicalJson(v[k])}`).join(",")}}`;
  return JSON.stringify(v);
}
var keyOf = (batchId, eventId) => `event:${batchId}:${eventId}`;
async function handleTwin(method, batchId, body, store) {
  if (method !== "GET" && method !== "POST")
    return { status: 405, body: { error: "method_not_allowed", message: "Use GET to read a batch or POST to add an event." } };
  if (!KNOWN_BATCHES.includes(batchId))
    return { status: 404, body: { error: "unknown_batch", batchId, message: `The product cloud has no batch called ${batchId}.` } };
  if (!store)
    return { status: 503, body: { error: "storage_unavailable", message: "The product cloud has no storage binding called TWIN." } };
  if (method === "GET") {
    const events = (await store.values(`event:${batchId}:`)).map((v) => JSON.parse(v)).sort((a, b) => Date.parse(a.recordedAt) - Date.parse(b.recordedAt) || a.eventId.localeCompare(b.eventId));
    return { status: 200, body: { batchId, product: PRODUCT.name, simulated: true, count: events.length, events } };
  }
  if (body === null || new TextEncoder().encode(body).length > MAX_BODY_BYTES)
    return { status: 413, body: { error: "too_large", message: `Send one event of at most ${MAX_BODY_BYTES / 1024} KB.` } };
  let event;
  try {
    event = JSON.parse(body);
  } catch {
    return { status: 400, body: { error: "invalid_json", message: "The body is not valid JSON." } };
  }
  const issues = validateEvent(event, batchId);
  if (issues.length) return { status: 400, body: { error: "invalid_event", message: "The event was rejected.", issues } };
  const e = event;
  const text = canonicalJson(e);
  const key = keyOf(batchId, e.eventId);
  const existing = await store.get(key);
  if (existing === text) return { status: 200, body: { status: "duplicate", event: JSON.parse(existing) } };
  if (existing !== null)
    return {
      status: 409,
      body: { error: "conflict", eventId: e.eventId, message: `Event ${e.eventId} already exists with different content. Use a new event ID for a new record.` }
    };
  await store.put(key, text);
  return { status: 201, body: { status: "created", event: JSON.parse(text) } };
}

// src/functions/twin.ts
var kvStore = (kv) => ({
  get: (k) => kv.get(k),
  put: (k, v) => kv.put(k, v),
  async values(prefix) {
    const names = [];
    let cursor;
    do {
      const page = await kv.list({ prefix, cursor });
      names.push(...page.keys.map((k) => k.name));
      cursor = page.list_complete ? void 0 : page.cursor;
    } while (cursor);
    const values = await Promise.all(names.map((n) => kv.get(n)));
    return values.filter((v) => v !== null);
  }
});
async function onRequest({ request, params, env }) {
  const batchId = String(params.batchId ?? "");
  const body = request.method === "POST" ? await request.text() : null;
  const { status, body: json } = await handleTwin(request.method, batchId, body, env.TWIN ? kvStore(env.TWIN) : null);
  const headers = { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" };
  if (status === 405) headers.allow = "GET, POST";
  return new Response(JSON.stringify(json), { status, headers });
}
export {
  onRequest
};
