import { describe, expect, it } from 'vitest';
import { batchPlace } from './data/vehicles';
import { makeStore, panelSize, stageInView, type AppState } from './store';

describe('the side panel', () => {
  it('opens small, then keeps the size the viewer chose until they go back to the overview', () => {
    const s = makeStore(true).getState;
    s().select('uht-unit');
    expect(s().full).toBe(false);
    s().setFull(true);
    s().closeDrawer();
    s().select('mixing-station');
    expect(s().full).toBe(true);
    s().resetView();
    expect(s().full).toBe(false);
  });

  it('opens at full height when AI ideas are on, because the idea is in a tab', () => {
    const s = makeStore(true).getState;
    s().toggleAi();
    s().select('uht-unit');
    expect(s()).toMatchObject({ tab: 'ai', full: true });

    const other = makeStore(true).getState;
    other().select('uht-unit');
    other().toggleAi();
    expect(other()).toMatchObject({ tab: 'ai', full: true });
  });

  it('shows one thing at a time: a checkpoint or a vehicle', () => {
    const s = makeStore(true).getState;
    s().select('uht-unit');
    s().selectVehicle('delivery-van', 'row-delivery-van');
    expect(s()).toMatchObject({ vehicle: 'delivery-van', selected: null, drawerOpen: true, activeStage: 'depot', returnFocusId: 'row-delivery-van' });
    expect(s().camera).toMatchObject({ kind: 'vehicle', id: 'delivery-van' });
    s().select('smart-shelf');
    expect(s()).toMatchObject({ vehicle: null, selected: 'smart-shelf', drawerOpen: true });
    s().selectVehicle('delivery-van');
    s().closeDrawer();
    expect(s()).toMatchObject({ vehicle: null, drawerOpen: false });
  });

  it('opens the exact record that was asked for, in the Data record tab', () => {
    const s = makeStore(true).getState;
    s().openRecord('evt-fac-intake-01', 'row-evt-fac-intake-01'); // the lab record at the same checkpoint is newer
    expect(s()).toMatchObject({ selected: 'ingredient-warehouse', tab: 'payload', full: true, record: 'evt-fac-intake-01', returnFocusId: 'row-evt-fac-intake-01' });
    s().setRecord('evt-fac-lab-01');
    expect(s().record).toBe('evt-fac-lab-01');
    s().select('ingredient-warehouse');
    expect(s().record).toBeNull(); // back to the newest record
  });

  it('tells the layout how much room the panel takes', () => {
    const s = makeStore(true).getState;
    expect(panelSize(s())).toBe('none');
    s().select('uht-unit');
    expect(panelSize(s())).toBe('small');
    s().setFull(true);
    expect(panelSize(s())).toBe('full');
    s().selectVehicle('delivery-van'); // a vehicle has no tabs, so its panel is always the small one
    expect(panelSize(s())).toBe('small');
    s().startTrace();
    expect(panelSize(s())).toBe('full');
    s().endTrace();
    s().closeDrawer();
    expect(panelSize(s())).toBe('none');
  });

  it('closes a vehicle that belongs to another stage, and keeps one that belongs to the chosen stage', () => {
    const s = makeStore(true).getState;
    s().selectVehicle('delivery-van');
    s().goStage('depot');
    expect(s().vehicle).toBe('delivery-van');
    s().goStage('farm');
    expect(s()).toMatchObject({ vehicle: null, drawerOpen: false });
  });

  it('marks the site a chosen vehicle is at, also after it has driven on', () => {
    const s = makeStore(true).getState;
    s().selectVehicle('depot-truck');
    expect(stageInView(s())).toBe('factory');
    s().seek(50);
    expect(stageInView(s())).toBe('depot');
    s().selectVehicle('delivery-van');
    s().seek(60);
    expect(stageInView(s())).toBe('store');
    s().goStage('store');
    expect(s().vehicle).toBe('delivery-van'); // the van is at the store, so its panel stays
    s().goStage('depot');
    expect(s().vehicle).toBeNull();
    expect(stageInView(s())).toBe('depot');
  });

  it('keeps the vehicle open when the journey is replayed', () => {
    const s = makeStore(true).getState;
    s().selectVehicle('delivery-van');
    s().nextEvent();
    s().replay();
    expect(s()).toMatchObject({ vehicle: 'delivery-van', drawerOpen: true, simSec: 0 });
  });

  it('brings the vehicle back after a recall trace', () => {
    const s = makeStore(true).getState;
    s().selectVehicle('depot-truck');
    s().startTrace();
    expect(s()).toMatchObject({ vehicle: null, drawerOpen: false });
    s().endTrace();
    expect(s()).toMatchObject({ vehicle: 'depot-truck', drawerOpen: true });
  });

  it('leaves the walkthrough alone: no vehicle opens while it plays, and none stays open when it starts', () => {
    const s = makeStore(true).getState;
    s().selectVehicle('delivery-van');
    s().openPage('checks');
    s().startWalk(0);
    expect(s()).toMatchObject({ vehicle: null, drawerOpen: false, page: null });
    s().selectVehicle('delivery-van');
    expect(s().vehicle).toBeNull();
  });
});

describe('the simulated scan', () => {
  it('moves the story to the scan, so the card and the red dot leave the shelf', () => {
    const s = makeStore(true).getState;
    s().seek(59);
    s().simulateScan();
    expect(s().released).toHaveLength(17);
    expect(batchPlace(s().simSec)).toEqual({ hotspot: 'carton-qr' });
    const now = s().simSec;
    s().simulateScan(); // a repeated scan changes nothing
    expect(s().simSec).toBe(now);
  });
});

describe('the full pages', () => {
  it('opens over the scene without losing the selection, and closes again', () => {
    const s = makeStore(true).getState;
    s().select('uht-unit');
    s().openPage('checks');
    expect(s()).toMatchObject({ page: 'checks', selected: 'uht-unit', drawerOpen: true });
    s().openPage(null);
    expect(s()).toMatchObject({ page: null, selected: 'uht-unit' });
  });

  it.each<[string, (s: AppState) => void]>([
    ['a vehicle', (s) => s.selectVehicle('delivery-van')],
    ['a checkpoint', (s) => s.select('uht-unit')],
    ['a stage', (s) => s.goStage('store')],
    ['the whole landscape', (s) => s.resetView()],
    ['the recall trace', (s) => s.startTrace()],
    ['AI ideas', (s) => s.toggleAi()],
    ['the checkpoint list', (s) => s.toggleList()],
  ])('gives way when the viewer asks for %s in the scene', (_, act) => {
    const s = makeStore(true).getState;
    s().openPage('vehicles');
    act(s());
    expect(s().page).toBeNull();
  });
});
