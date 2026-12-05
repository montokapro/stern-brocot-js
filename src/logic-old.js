// const isValidRow = (row) => (
//   Array.isArray(row) &&
//   row.length === 2 &&
//   row.every((value) => Number.isInteger(value))
// );

// export const unpackMatrix2x2 = (matrix) => {
//   if (!Array.isArray(matrix) || matrix.length !== 2 || !matrix.every(isValidRow)) {
//     throw new Error("Expected a 2x2 array of integers [[a, b], [c, d]].");
//   }
//   return [matrix[0][0], matrix[0][1], matrix[1][0], matrix[1][1]];
// };

// export const normalizeMatrix2x2 = (matrix) => {
//   const [a, b, c, d] = unpackMatrix2x2(matrix);
//   return [
//     [a, b],
//     [c, d]
//   ];
// };

export const sumRows = (matrix) => (
  matrix.map((row) => row.reduce((sum, value) => sum + value, 0n))
);

// test("matrixRowSums sums each row of a matrix", () => {
//   expect(matrixRowSums([[3, -1], [1, 2]])).toEqual([2, 3]);
//   expect(matrixRowSums([[1, 2, 3], [4, 5, 6]])).toEqual([6, 15]);
// });

export const continuedFraction = (num, den) => {
  // if (!Number.isInteger(num) || !Number.isInteger(den) || den === 0) {
  //   throw new Error("Numerator and denominator must be integers with non-zero denominator.");
  // }

  const step = (a, b, acc) => {
    if (b === 0) {
      return acc;
    }
    const q = Math.floor(a / b);
    const rem = a - q * b;
    return step(b, rem, acc.concat(q));
  };

  const normalizedNum = den < 0 ? -num : num;
  const normalizedDen = den < 0 ? -den : den;
  return step(normalizedNum, normalizedDen, []);
};

const toPartialSums = (terms) => terms.reduce(
  (acc, term) => {
    const nextSum = acc.total + term;
    return {
      total: nextSum,
      sums: acc.sums.concat(nextSum)
    };
  },
  { total: 0, sums: [] }
).sums;

const reduceDyadic = (n, k) => (
  k > 0 && n % 2 === 0
    ? reduceDyadic(n / 2, k - 1)
    : { n, k }
);

export const minkowskiDyadic = (num, den) => {
  // if (!Number.isInteger(num) || !Number.isInteger(den) || den === 0) {
  //   throw new Error("Numerator and denominator must be integers with non-zero denominator.");
  // }
  if (num === 0) {
    return { n: 0, k: 0 };
  }

  const cf = continuedFraction(num, den);
  const a0 = cf[0];
  const terms = cf.slice(1);

  if (terms.length === 0) {
    return { n: a0, k: 0 };
  }

  const partialSums = toPartialSums(terms);
  const maxSum = partialSums[partialSums.length - 1];
  const initialK = Math.max(0, maxSum - 1);

  const initialN = a0 * (2 ** initialK);
  const rawN = partialSums.reduce((acc, sum, index) => {
    const sign = index % 2 === 0 ? 1 : -1;
    const exp = initialK + 1 - sum;
    return acc + sign * (2 ** exp);
  }, initialN);

  return reduceDyadic(rawN, initialK);
};

export const getRationalSpec = (matrix) => {
  const [numerator, denominator] = matrixRowSums(matrix);

  if (denominator === 0) {
    throw new Error("Denominator (c + d) cannot be zero.");
  }

  return {
    a,
    b,
    c,
    d,
    numerator,
    denominator,
    numOp: b < 0 ? "−" : "+",
    numRightAbs: Math.abs(b),
    denOp: d < 0 ? "−" : "+",
    denRightAbs: Math.abs(d)
  };
};

export const getDyadicSpec = (matrix) => {
  const [numerator, denominator] = matrixSumRows(matrix);

  // if (den === 0) {
  //   throw new Error("Denominator (c + d) cannot be zero.");
  // }

  const { n, k } = minkowskiDyadic(num, den);
  return {
    n,
    k,
    isNegative: n < 0,
    absN: Math.abs(n),
    value: n / (2 ** k)
  };
};

const signOfBigInt = (value) => (
  value > 0n ? 1 : value < 0n ? -1 : 0
);

// Takes a two by two matrix of BigInts.
export const matrixFloat = (matrix) => {
  const [numerator, denominator] = sumRows(matrix);

  if (denominator === 0n) {
      if (numerator === 0n) {
	        return Number.NaN;
	    }

	    if (numerator > 0n) {
	        return Number.POSITIVE_INFINITY;
	    }

	    if (numerator < 0n) {
	        return Number.NEGATIVE_INFINITY;
	    }
  }

  return Number(numerator) / Number(denominator);
};

export const computeFontSize = ({ width, height, charCount, verticalFactor = 1.4 }) => {
  const safeWidth = Math.max(24, Number(width) || 100);
  const safeHeight = Math.max(16, Number(height) || 40);
  const chars = Math.max(1, charCount);

  const byHeight = safeHeight / verticalFactor;
  const byWidth = (safeWidth / chars) * 1.65;

  return Math.max(8, Math.min(byHeight, byWidth));
};
