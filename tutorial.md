## Path

The path is the address of a node in our tree. Every other view is computed from it. A path is comprised of any number of movements in sequence.

Any node in our tree is reachable by movements in four directions. We will label these as $L$, $R$, $L^{-1}$ and $R^{-1}$, for reasons we will explain later. $L$ and $R$ go down-left and down-right. $L^{-1}$ and $R^{-1}$ go up-right and up-left. Our start node has an empty path, because we don't need to move to reach it.

[Observe this yourself by opening the following link in a new tab.](https://montokapro.github.io/stern-brocot-js/?view=paths&dir=both&depth=1&path=&explain=false&prepend=false)

Any directions that aren't diagonal from each other are sufficient to form a tree. We've arbitrarily picked $L$ and $R$ as the directions by which we will define our tree, and have labeled them to this effect.

[Change the "both" option to "down", and change the depth to "3". You may open this link instead to jump to this point in the tutorial.](https://montokapro.github.io/stern-brocot-js/?view=paths&dir=down&depth=3&path=&explain=false&prepend=false)

When we move in a single direction twice, we notate the path using exponents. Two steps right is $R^2$, for example.

[Click on this node or pressing down-right on your keyboard twice to move to $R^2$.](https://montokapro.github.io/stern-brocot-js/?view=paths&dir=down&depth=3&path=RR&explain=false&prepend=false)

Notice that after moving, you see a trail leading back to the start node. What moves would we need to get back to where we started?

[Click explain.](https://montokapro.github.io/stern-brocot-js/?view=paths&dir=down&depth=3&path=RR&explain=true&prepend=false)

$P$ is the path to our current node. You can see that to get back to where we came from, we will need to append two $R^{-1}$ moves to our current path $P$. An up-left movement $R^{-1}$ is the inverse of a down-right movement $R$. So $R^2R^{-2}$ is the same as never having moved at all.

[Click explain again, then return to the start node by clicking on it or pressing up-left twice.](https://montokapro.github.io/stern-brocot-js/?view=paths&dir=down&depth=3&path=&explain=false&prepend=false)

Moving up-left undoes a down-right movement. But what if we tried to move up _before_ moving down?

[Change the direction from "down" to "both" to see the full tree of possible movements.](https://montokapro.github.io/stern-brocot-js/?view=paths&dir=both&depth=3&path=&explain=false&prepend=false)

It's a little overwhelming! We label the other two directions $L^{-1}$ and $R^{-1}$, because they undo left and right movements respectively. You are seeing all combinations of inverse and non-inverse movements displayed on the screen.

[See if you can move your way to $R^{-2}L$.](https://montokapro.github.io/stern-brocot-js/?view=paths&dir=both&depth=3&path=rrL&explain=false&prepend=false)

You might wonder what the "prepend" setting does. To this point our movements have appended to the path. When this button is enabled, movements are prepended instead. The trail adjusts to show this, because it shows the sequence of moves that undo starting from the front of the path.

[Go ahead and click the "Prepend" button!](https://montokapro.github.io/stern-brocot-js/?view=paths&dir=down&depth=3&path=rrL&explain=false&prepend=true)

Notice how we need to prepend two down-right movements of $R$ to undo the $R^{-2}$ movements at the beginning of our path. Click around on this view to get a feel for how movement works yourself, sans dictation.

[If you get lost, click the "Reset" button to jump to the start node.](https://montokapro.github.io/stern-brocot-js/?view=paths&dir=down&depth=3&path=rrL&explain=false&prepend=true)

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
1 & 0 \\
-1 & 1
\end{pmatrix} \quad
R^{-1} = \begin{pmatrix}
1 & -1 \\
0 & 1
\end{pmatrix}
$$

Our start node is the identity matrix. Multiplying with the identity matrix does not change the original matrix. 

$$
I = \begin{pmatrix} 1 & 0 \\ 0 & 1 \end{pmatrix}, \quad M \cdot I = M = I \cdot M
$$

[See each of these matrices laid out visually here.](https://montokapro.github.io/stern-brocot-js/?view=matrices&dir=both&depth=1&path=&explain=false&prepend=false)

Trying to reason how multiplying these four matrices works is rather hard to visualize. If we label values in the center matrix, we can show what happens when we multiply these matrices like $M \cdot L$ or $M \cdot R$, where $M$ is our current matrix.

[Press the explain button to show the effect of matrix multiplication.](https://montokapro.github.io/stern-brocot-js/?view=matrices&dir=both&depth=1&path=&explain=true&prepend=false)

When multiplying $L$ and $L^{-1}$ we modify the left column of the original matrix. When multiplying $R$ and $R^{-1}$ we modify the right column instead. But what happens if we switch the order of multiplication to look like $L \cdot M$ or $R \cdot M$?

[Press the prepend button to flip the order of matrix multiplication.](https://montokapro.github.io/stern-brocot-js/?view=matrices&dir=both&depth=1&path=&explain=true&prepend=true)

This looks slightly different! Now $L$ and $L^{-1}$ multiplications modify the lower row of the matrix, and $R$ and $R^{-1}$ multiplications modify the upper row of the matrix. Note though that the four matrices $L$, $R$, $L^{-1}$, and $R^{-1}$ _haven't changed_. We are just modifying the order in which we multiply.

[Press explain again and observe the matrices haven't changed.](https://montokapro.github.io/stern-brocot-js/?view=matrices&dir=both&depth=1&path=&explain=false&prepend=true)

By continually multiplying these four matrices in different orders we can reach additional matrices. We can reach any integer matrix with determinant $1$ this way. Because there are infinitely many, we can't display them all on the screen at once!

$$
M = \begin{pmatrix} a & b \\ c & d \end{pmatrix}, \quad \det(M) = ad - bc = 1
$$

[Increase the depth to "3" to see more matrices with determinant $1$.](https://montokapro.github.io/stern-brocot-js/?view=matrices&dir=both&depth=3&path=&explain=false&prepend=true)

## Rationals

Each matrix can reduce to a rational, where $a$, $b$, $c$, and $d$ are the labels of variables in our $2$ by $2$ matrix. We'll start with "Explain" enabled to make this connection clear. First we will look at the Stern-Brocot tree, which is where the $L$ and $R$ path notation arose from. 

[Start here.](https://montokapro.github.io/stern-brocot-js/?view=rationals&dir=up&depth=1&path=&explain=true&prepend=false)

What you are looking at is the mediant function. Given two pairs of integers expressed as fractions $\frac{a}{b}$ and $\frac{c}{d}$, their mediant is:

$$
\frac{a}{b} \oplus \frac{c}{d} = \frac{a + c}{b + d}
$$

In matrix form, if you place the two parent fractions side by side as columns, the mediant is the sum of those columns:

$$
M = \begin{pmatrix} a & c \\ b & d \end{pmatrix} \implies \frac{a + c}{b + d}
$$

From this perspective, we can see that the center node is derivable from its upper neighboring nodes, such that the center node lies in between its neighbors.

$$
\frac{a}{b} < \frac{a + c}{b + d} < \frac{c}{d}
$$

[Now, click "Prepend".](https://montokapro.github.io/stern-brocot-js/?view=rationals&dir=up&depth=1&path=&explain=true&prepend=true)

The Calkin-Wilf tree is much simpler in its representation. Instead of defining the center by its neighbors, we define the neighbors as a function of the center node. This is even easier to see when looking downward.

[Click "Down".](https://montokapro.github.io/stern-brocot-js/?view=rationals&dir=down&depth=1&path=&explain=true&prepend=true)

Starting from a pair of integers $\frac{p}{q}$, its two downward children are:

$$
\text{left}\!\left(\frac{p}{q}\right) = \frac{p}{p + q}, \qquad \text{right}\!\left(\frac{p}{q}\right) = \frac{p + q}{q}
$$

Of course, we'd rather see some numbers! The Calkin-Wilf tree can enumerate every rational, and it enumerates the simplest numbers first, as you would hope. Each rational appears only once in the tree when looking downward. You won't find both $\frac{2}{4}$ and $\frac{1}{2}$ because they reduce to the same rational.

[Click "Down" and increase the depth to "3".](https://montokapro.github.io/stern-brocot-js/?view=rationals&dir=down&depth=1&path=&explain=false&prepend=true)

You'll notice that all numbers along the diagonals differ by a value of $1$. This is a cool property, but the Stern-Brocot tree has an equally interesting property.

[Click "Append".](https://montokapro.github.io/stern-brocot-js/?view=rationals&dir=down&depth=1&path=&explain=false&prepend=false)

Just like the Stern-Brocot tree, all rationals are enumerable - in fact the exact same rationals appear on the screen. But this time, the rationals are ordered from left to right, from smallest to largest. This acts as a sort of lookup table in the event that you wanted to know which rational was bigger than another. But what happens if we allow ourselves to look upward in the tree?

[Click "Append".](https://montokapro.github.io/stern-brocot-js/?view=rationals&dir=down&depth=1&path=&explain=false&prepend=false)

Aah! What is that! Is that division by zero? Not to mention we see both $\frac{1}{-2}$ and $\frac{-1}{2}$. Why display the same number twice, in different ways too?!

First of all, let's address the division by zero. First, we need to accept that these numbers are projections of the matrix. Each of the cells of our 2 by 2 matrix are separate values, and then we project onto the rationals by summing the top and bottom rows. This projection lets us extend the tree upwards past $\frac{1}{1}$, where as normally we could not. We defer division to the last possible moment when displaying the rationals. Even the act of adding cells together destroys some information once we extend upwards. This means we can reach the same number twice, sometimes with different signage.

[Let's zigzag our way up-left then down-left three times.](https://montokapro.github.io/stern-brocot-js/?view=rationals&dir=both&depth=3&path=rLrLrL&explain=false&prepend=false)

Somehow we ended up at $\frac{-1}{-1}$. We are looking at the same tree, but with every sign flipped. And if we do this again, we get all the way back to $\frac{1}{1}$

[Repeat.](https://montokapro.github.io/stern-brocot-js/?view=rationals&dir=both&depth=3&path=rLrLrLrLrLrL&explain=false&prepend=false)

Okay, we are back to $\frac{1}{1}$ again. Zigzagging feels pretty special. What happens if we zigzag downward?

[Zigzag down-right then down-left three times.](https://montokapro.github.io/stern-brocot-js/?view=rationals&dir=both&depth=3&path=rLrLrLrLrLrLRLRLRL&explain=false&prepend=false)

If you were attentive, you might have caught on that we are moving through pairs of Fibonnaci numbers. And if you were _really_ attentive, you may have noticed that we are getting closer and closer to the golden ratio. In fact, if you zigzag upwards instead of downwards, you would approach the _negative_ golden ratio. It's enough to make your head spin.
