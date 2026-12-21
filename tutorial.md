## Path

The path is the address of a node in our tree. Every other view is computed from it. A path is comprised of any number of movements in sequence.

Any node in our tree is reachable by movements in four directions. We will label these as $L$, $R$, $L^{-1}$ and $R^{-1}$, for reasons we will explain later. $L$ and $R$ go down-left and down-right. $L^{-1}$ and $R^{-1}$ go up-right and up-left. Our start node has an empty path, because we don't need to move to reach it.

[Observe this yourself by opening the following link in a new tab.](http://localhost:8000/?view=paths&dir=both&depth=1&path=&explain=false&prepend=false)

Any directions that aren't diagonal from each other are sufficient to form a tree. We've arbitrarily picked $L$ and $R$ as the directions by which we will define our tree, and have labeled them to this effect.

[Change the "both" option to "down", and change the depth to "3". You may open this link instead to jump to this point in the tutorial.](http://localhost:8000/?view=paths&dir=down&depth=3&path=&explain=false&prepend=false)

When we move in a single direction twice, we notate the path using exponents. Two steps right is $R^2$, for example.

[Click on this node or pressing down-right on your keyboard twice to move to $R^2$.](http://localhost:8000/?view=paths&dir=down&depth=3&path=RR&explain=false&prepend=false)

Notice that after moving, you see a trail leading back to the start node. What moves would we need to get back to where we started?

[Click explain.](http://localhost:8000/?view=paths&dir=down&depth=3&path=RR&explain=true&prepend=false)

$P$ is the path to our current node. You can see that to get back to where we came from, we will need to append two $R^{-1}$ moves to our current path $P$. An up-left movement $R^{-1}$ is the inverse of a down-right movement $R$. So $R^2R^{-2}$ is the same as never having moved at all.

[Click explain again, then return to the start node by clicking on it or pressing up-left twice.](http://localhost:8000/?view=paths&dir=down&depth=3&path=&explain=false&prepend=false)

Moving up-left undoes a down-right movement. But what if we tried to moving up _before_ moving down?

[Change the direction from "down" to "both" to see the full tree of possible movements.](http://localhost:8000/?view=paths&dir=both&depth=3&path=&explain=false&prepend=false)

It's a little overwhelming! We label the other two directions $L^{-1}$ and $R^{-1}$, because they undo left and right movements respectively. You are seeing all combinations of inverse and non-inverse movements displayed on the screen.

[See if you can move your way to $R^{-2}L$.](http://localhost:8000/?view=paths&dir=both&depth=3&path=rrL&explain=false&prepend=false)

You might wonder what the "prepend" setting does. To this point our movements have appended to the path. When this button is enabled, movements are prepended instead. The trailadjusts to show this, because it shows the sequence of moves that undo starting from the front of the path.

[Go ahead and click the "Prepend" button!](http://localhost:8000/?view=paths&dir=down&depth=3&path=rrL&explain=false&prepend=true)

Notice how we to prepend two down-right movements of $R$ to undo the $R^{-2}$ movements at the beginning of our path. Click around on this view to get a feel for how movement works yourself, sans dictation.

[If you get lost, click the "Reset" button to jump to the start node.](http://localhost:8000/?view=paths&dir=down&depth=3&path=rrL&explain=false&prepend=true)

## Matrices

Paths are interesting enough, but real power comes from considering the path as a series of matrices, which we can reduce by multiplying. We will define these matrices as the following:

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

Our start node is the identity matrix. Multiplying with the identity matrix does not change the original matrix. 

$$
I = \begin{pmatrix} 1 & 0 \\ 0 & 1 \end{pmatrix}, \quad M \cdot I = M = I \cdot M \quad
$$

[See each of these matrices laid out visually here.](https://montokapro.github.io/stern-brocot-js/?view=matrices&dir=both&depth=1&path=&explain=false&prepend=false)

Trying to reason how multiplying these four matrices works is rather hard to visualize. If we label values in the center matrix, we can show what happens when we multiply these matrices like $M \cdot L$ or $M \cdot R$, where $M$ is our current matrix.

[Press the explain button to show the effect of matrix multiplication.](https://montokapro.github.io/stern-brocot-js/?view=matrices&dir=both&depth=1&path=&explain=true&prepend=false)

When multiplying $L$ and $L^{-1}$ we modify the left column of the original matrix. When multiplying $R$ and $R^{-1}$ we modify the right column instead. But what happens if we switch the order of multiplication to look like $L \cdot M$ or $M \cdot R$

[Press the prepend button to flip the order of matrix multiplication.](https://montokapro.github.io/stern-brocot-js/?view=matrices&dir=both&depth=1&path=&explain=tue&prepend=true)

This looks slightly different! Now $L$ and $L^{-1}$ multiplications modify the lower row of the matrix, and $R$ and $R^{-1}$ multiplications modify the upper row of the matrix. Note though that the four matrices $L$, $R$, $L^{-1}$, and $R^{-1}$ _haven't changed_. We are just modifying the order in which we multiply.

[Press explain again and observe the matrices haven't changed.](https://montokapro.github.io/stern-brocot-js/?view=matrices&dir=both&depth=1&path=&explain=false&prepend=true)

By continually multiplying these four matrices in different orders we can reach additional matrices. We can reach any matrix with determinant $1$ this way. Because there are an infinite amount, we can't display them all on the screen at once!

$$
M = \begin{pmatrix} a & b \\ c & d \end{pmatrix}, \quad \det(M) = ad - bc = 1
$$

[Increase the depth to "3" to see more matrices with determinant $1$.](https://montokapro.github.io/stern-brocot-js/?view=matrices&dir=both&depth=3&path=&explain=false&prepend=true)

## Rationals

The a` and `b` in the explain modes come from the matrix multiplication 

http://localhost:8000/?view=matrix&dir=both&depth=3&path=&explain=true&prepend=false
http://localhost:8000/?view=matrix&dir=both&depth=3&path=&explain=true&prepend=true

## Reverse

### Stern-Brocot

When `Reverse` mode is off, and we look down, we see the Stern-Brocot tree.

http://localhost:8000/?view=rationals&dir=down&depth=3&path=&explain=true&prepend=false

The Stern-Brocot tree enumerates every rational if you iterate deep enough. And each of these rationals are ordered by magnitude.

### Calkin-Wilf

When `Reverse` is on, and we look down, we get the Calkin-Wilf tree.

http://localhost:8000/?view=rationals&dir=down&depth=3&path=&explain=true&prepend=true

Note that along every diagonal perpendicular to the center box, we can add $1$ to generate the next node.

Exercise for the reader: under what conditions does this hold? It might have something to do with the golden ratio and fibonnaci sequence.

### Nested Continued Fractions

Look at the diagonal running through L^-1.

Let's interpret 

http://localhost:8000/?view=nested-continued-fractions&dir=both&depth=3&path=l&explain=false&prepend=true

Now under the rational interpretation, all of these look like infinity.

http://localhost:8000/?view=rationals&dir=both&depth=3&path=l&explain=false&prepend=true

But under the nested continued fraction interpretation, each of these instead are different flavors of infinity, like you might find in the hyperreals. You get inf - 1, inf, inf + 1, etc.

Idea: what about the dyadic rationals?

http://localhost:8000/?view=dyadic&dir=both&depth=3&path=l&explain=false&prepend=true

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

