## Path

The path is the purest expression of our number system.

### Navigation

Any node on our graph is reachable by combinations of these four directions. We will label these as $L$, $R$, $L^{-1}$ and $R^{-1}$, for reasons we will explain later.
https://montokapro.github.io/stern-brocot-js/?view=paths&dir=both&depth=1&path=&explain=false&left=false

The path to any given node is an address composed by sequential directions. The path to the start node is empty, because you don't need to move to reach the start node.

Any two adjacent directions are sufficient to form a tree. We've arbitrailly picked $L$ and $R$ as the directions by which we will define our tree, and have labeled them to this effect.
https://montokapro.github.io/stern-brocot-js/?view=paths&dir=down&depth=1&path=&explain=false&left=false

We then pick L^-1 and R^-1 as the directions that undo left and right movements down a tree respectively. These are the inverses of $L$ and $R$ respectively.

For example, let's say we have already moved to the node with the address RL^2. You can get here yourself by clicking the RL^2 node.
https://montokapro.github.io/stern-brocot-js/?view=paths&dir=down&depth=3&path=RLL&explain=false&left=false

Now if I click explain, you can see that from the path P, which represents our current location, I need to undo two left moves and one right move to get back to the center. We denote this as $PL^{-2}R^{-1}$.
https://montokapro.github.io/stern-brocot-js/?view=paths&dir=down&depth=3&path=RLL&explain=true&left=false

What happens if you allow the ability to undo a movement you've never made? This would be like moving backwards _before_ moving forwards. If you allow this, you are no longer constraining yourself to a tree. You are now walking a graph.
https://montokapro.github.io/stern-brocot-js/?view=paths&dir=both&depth=3&path=&explain=false&left=false

### Reverse

When `Reverse` is pressed, paths are reversed.

Note the difference between the following:
http://localhost:8000/?view=paths&dir=down&depth=3&path=LLR&explain=false&left=false
http://localhost:8000/?view=paths&dir=down&depth=3&path=LLR&explain=false&left=true

Normally we append changes to the path to the right. When reversed, we prepend to the left.

When you enable `Reverse` after you have already traversed down a path, the highlighted path shows the order in which the moves were taken _in reverse_.

When we move down a path twice in a single direction, we notate the path using exponentials. Two steps left would be L^2, for example.
http://localhost:8000/?view=paths&dir=down&depth=3&path=LL&explain=false&left=true

If instead of moving down-left, you move up-right, then you apply the inverse L^-1. Apply it twice and you get L^-2.
http://localhost:8000/?view=paths&dir=up&depth=3&path=ll&explain=false&left=true

Path concatonation is not commutative, but inverses terms do cancel and reduce. RLR^-1 * RL^-2R^-1 = RL * L^-2R^-1 = RL^-1R^-1.

### Explain

When you choose explain you'll see a `P` pop up out of nowhere. In explain mode, all of surrounding paths are relative to the center path P. You can clearly see that normally moving appends, but it instead prepends when in `Reverse` mode.

If you think of the path as series of matrix multiplications, you can see that in `Reverse` we multiply on the left, but otherwise we multiply on the right.

## Matrices

One way to interpret these paths is as matrix multiplications.

$$
L = \begin{pmatrix}
1 & 0 \\
1 & 1
\end{pmatrix} \quad
R = \begin{pmatrix}
1 & 1 \\
0 & 1
\end{pmatrix} \quad
L^{-1} = \begin{pmatrix}
1 & -1 \\
0 & 1
\end{pmatrix} \quad
R^{-1} = \begin{pmatrix}
1 & 0 \\
-1 & 1
\end{pmatrix}
$$

You can see each of these laid out visually here:
https://montokapro.github.io/stern-brocot-js/?view=matrices&dir=both&depth=1&path=&explain=false&left=false

### Reverse

When `Reverse` is off, matrix multiplication occurs on the right like M * L or M * R. In `Reverse` matrix multiplication is flipped.

### Explain

You can see interpret the path as a series of matrix multiplications, where P is the matrix being multiplied.

http://localhost:8000/?view=paths&dir=up&depth=3&path=&explain=true&left=false
http://localhost:8000/?view=paths&dir=up&depth=3&path=&explain=true&left=true

## Rationals

The a` and `b` in the explain modes come from the matrix multiplication 

http://localhost:8000/?view=matrix&dir=both&depth=3&path=&explain=true&left=false
http://localhost:8000/?view=matrix&dir=both&depth=3&path=&explain=true&left=true

## Reverse

### Stern-Brocot

When `Reverse` mode is off, and we look down, we see the Stern-Brocot tree.

http://localhost:8000/?view=rationals&dir=down&depth=3&path=&explain=true&left=false

The Stern-Brocot tree enumerates every rational if you iterate deep enough. And each of these rationals are ordered by magnitude.

### Calkin-Wilf

When `Reverse` is on, and we look down, we get the Calkin-Wilf tree.

http://localhost:8000/?view=rationals&dir=down&depth=3&path=&explain=true&left=true

Note that along every diagonal perpendicular to the center box, we can add $1$ to generate the next node.

Exercise for the reader: under what conditions does this hold? It might have something to do with the golden ratio and fibonnaci sequence.

### Nested Continued Fractions

Look at the diagonal running through L^-1.

Let's interpret 

http://localhost:8000/?view=nested-continued-fractions&dir=both&depth=3&path=l&explain=false&left=true

Now under the rational interpretation, all of these look like infinity.

http://localhost:8000/?view=rationals&dir=both&depth=3&path=l&explain=false&left=true

But under the nested continued fraction interpretation, each of these instead are different flavors of infinity, like you might find in the hyperreals. You get inf - 1, inf, inf + 1, etc.

Idea: what about the dyadic rationals?

http://localhost:8000/?view=dyadic&dir=both&depth=3&path=l&explain=false&left=true

## More ideas

What about highlighting all nodes from one path to another (the shortest path). I could use this to highlight diagonals for example.

### major mode, minor mode

- Path
  - left-right
  - christoffel
- Matrix
- Rational
- Dyadic rational
  - fractional
  - decimal

