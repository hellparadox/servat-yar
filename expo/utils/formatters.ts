export function formatNumber(num: number): string {
  if (num >= 1_000_000_000) {
    return (num / 1_000_000_000).toFixed(1).replace(/\.0$/, '') + 'B';
  }
  return num.toLocaleString('en-US');
}

export function formatCurrency(amount: number, currency: string = 'toman'): string {
  const formatted = formatNumber(Math.abs(amount));
  const sign = amount < 0 ? '-' : '';
  switch (currency) {
    case 'toman':
      return `${sign}${formatted} تومان`;
    case 'usd':
      return `${sign}$${formatted}`;
    case 'eur':
      return `${sign}€${formatted}`;
    case 'gold_gram':
      return `${sign}${formatted} گرم طلا`;
    case 'silver_gram':
      return `${sign}${formatted} گرم نقره`;
    case 'btc':
      return `${sign}${formatted} BTC`;
    case 'eth':
      return `${sign}${formatted} ETH`;
    case 'usdt':
      return `${sign}${formatted} USDT`;
    default:
      return `${sign}${formatted}`;
  }
}

export function abbreviateNumber(num: number): string {
  if (num >= 1_000_000_000_000) {
    return (num / 1_000_000_000_000).toFixed(1) + ' هزار میلیارد';
  }
  if (num >= 1_000_000_000) {
    return (num / 1_000_000_000).toFixed(1) + ' میلیارد';
  }
  if (num >= 1_000_000) {
    return (num / 1_000_000).toFixed(1) + ' میلیون';
  }
  if (num >= 1_000) {
    return (num / 1_000).toFixed(1) + ' هزار';
  }
  return String(num);
}
