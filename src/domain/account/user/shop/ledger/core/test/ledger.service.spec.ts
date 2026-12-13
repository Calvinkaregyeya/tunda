import { LedgerEntryModel } from '../../../../../../../model';
import { LedgerRepository } from '../ledger.repo';
import { LedgerService } from '../ledger.service';

describe('LedgerService', () => {
  const entry = (amount: number) => Object.assign(new LedgerEntryModel(), { amount });

  function serviceReturning(entries: LedgerEntryModel[]) {
    const ledgerRepository = { findAll: jest.fn().mockResolvedValue(entries) };
    return new LedgerService(ledgerRepository as unknown as LedgerRepository);
  }

  it('adds up the balance from the entries it returns, so the two always agree', async () => {
    const entries = [entry(4500.5), entry(-150000), entry(1000)];
    const ledger = await serviceReturning(entries).get('shop-1');

    expect(ledger.entries).toBe(entries);
    expect(ledger.balance).toBe(-144499.5);
  });

  it('rounds the balance to cents', async () => {
    const ledger = await serviceReturning([entry(0.1), entry(0.2)]).get('shop-1');
    expect(ledger.balance).toBe(0.3);
  });

  it('has a balance of 0 when there are no entries', async () => {
    await expect(serviceReturning([]).get('shop-1')).resolves.toEqual({ balance: 0, entries: [] });
  });
});
