import { describe, expect, it } from 'vitest';
import { seeded } from '../stage/random';
import { countryById } from './archive';
import { countryOfZone, turnsFrom, ZONES } from './homeCountry';

const ids = [...countryById.keys()];

describe('the country a device is in', () => {
  it('knows every country of the catalogue, and only them', () => {
    expect(Object.keys(ZONES).sort()).toEqual([...ids].sort());
    for (const id of ids) if (id !== 'australia') expect(ZONES[id], id).not.toEqual([]);
  });

  it('gives each zone to one country, under its old name too', () => {
    const zones = Object.values(ZONES).flat();
    expect(new Set(zones).size).toBe(zones.length);
    expect(countryOfZone('Asia/Jerusalem')).toBe('israel');
    expect(countryOfZone('Europe/Kiev')).toBe('ukraine');
    expect(countryOfZone('Australia/Sydney')).toBe('australia');
    expect(countryOfZone('America/New_York')).toBeUndefined();
    expect(countryOfZone('UTC')).toBeUndefined();
  });
});

describe('the turns of the ball', () => {
  it('shows every country once, the first one first, the rest in a new order', () => {
    const one = turnsFrom(ids, 'israel', seeded(1));
    const two = turnsFrom(ids, 'israel', seeded(2));
    expect(one[0]).toBe('israel');
    expect(two[0]).toBe('israel');
    expect([...one].sort()).toEqual([...ids].sort());
    expect(one).not.toEqual(two);
  });

  it('is only the shuffled countries when the place is not one of them', () => {
    expect(turnsFrom(ids, undefined, seeded(1))).toHaveLength(ids.length);
    expect([...turnsFrom(ids, 'nowhere', seeded(1))].sort()).toEqual([...ids].sort());
  });
});
