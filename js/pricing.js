/* Single pricing calculator.
   Selling price is authoritative for cart and checkout totals.
   A reference price is display-only. It is never a payable amount.
   reference = selling * 1.20 is a declared reference basis, not a historical sale.
   Discount percent is (reference - selling) / reference, which is 16.67%
   when the reference is 20% higher than the selling price. */
(function () {
  function roundMoney(value) {
    return Math.round((Number(value) + Number.EPSILON) * 100) / 100;
  }

  function referenceFromSelling(sellingPrice) {
    return roundMoney(Number(sellingPrice) * 1.2);
  }

  function quote(sellingPrice, verifiedReferencePrice) {
    var selling = roundMoney(sellingPrice);
    var reference = verifiedReferencePrice == null ? null : roundMoney(verifiedReferencePrice);
    if (reference == null || !(reference > selling)) reference = null;
    var discountAmount = reference == null ? 0 : roundMoney(reference - selling);
    var discountPercent = reference == null ? 0 : (discountAmount / reference) * 100;
    return {
      sellingPrice: selling,
      referencePrice: reference,
      discountAmount: discountAmount,
      discountPercent: discountPercent,
      hasReference: reference != null
    };
  }

  function formatPercent(value) {
    return (Math.round(Number(value) * 100) / 100).toFixed(2).replace(/\.?0+$/, "");
  }

  function formatMoney(amount, symbol) {
    var n = roundMoney(amount);
    var text = Math.abs(n - Math.round(n)) < 0.001 ? String(Math.round(n)) : n.toFixed(2);
    return (symbol || "") + text;
  }

  window.PerfumePricing = {
    roundMoney: roundMoney,
    referenceFromSelling: referenceFromSelling,
    quote: quote,
    formatPercent: formatPercent,
    formatMoney: formatMoney
  };
})();
