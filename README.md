# Ticket Rail

Ticket Rail is a single-computer order-ticket board for a takeout and delivery counter. Staff add a ticket, then move it through Making, Ready, and Out. It runs in the browser with no account, server, or subscription.

## How to run

Open `index.html` directly in a browser. You can also serve this folder with any static file server and open the local address it prints.

## Columns

New tickets start in **Making**. Each ticket can move forward one stage or back one stage: Making, then Ready, then Out. Tickets cannot skip a column. Within a column, the oldest tickets stay at the top. Tickets in Out can be removed one at a time, or all at once with **Clear all Out**, which asks for confirmation.

## Data

Tickets are stored only in this browser on this computer, under the localStorage key `ticket-rail`. Nothing is sent to a server.

## Export and import

**Export** downloads the current board as `ticket-rail.json`. **Import** asks for confirmation, then replaces the board with the tickets in the chosen JSON file. If the file is not a valid board, Ticket Rail shows a message and leaves the current board unchanged.

Clearing browser data clears the board unless it was exported first.

## License

MIT. See LICENSE.
