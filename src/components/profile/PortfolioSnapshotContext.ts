import { createContext, useContext } from 'react';

// Submitted applications are immutable snapshots, not the live public portfolio.
export const PortfolioSnapshotContext = createContext(false);
export const useHistoricalPortfolio = () => useContext(PortfolioSnapshotContext);
