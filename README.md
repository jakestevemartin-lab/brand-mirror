# Brand Mirror

Create the foundation for "Brand Mirror", a web app (desktop first, works on phone) that helps founders build a personal brand. Keep this first step small: only the foundation below. Other screens and logic will be added later through GitHub, so don't build anything else.

1. Enable Lovable Cloud with email sign-in using a one-time 6-digit code (no passwords).
2. Design tokens used everywhere: background #F7F3EC, cards #FFFFFF, text #1E1C1A, secondary text #615B53, lines #E7E0D4, one accent coral #E2603F (accent text #B44322, tint #FBE6DC). Headings in Fraunces (serif), body in Inter. Primary buttons are near-black #1E1C1A with white text, 16px radius. No em dashes in any copy.
3. Two pages only:
 - Welcome (/): small "Brand Mirror" wordmark top left, "Log in" top right. Centered column: a round placeholder for Charvi's avatar (156px), H1 "Your story is your brand.", text "I'm Charvi. Talk to me for 8 minutes and I'll show you how people see you, and what to post this week.", a "Get started" button, and a small line "Personal branding for founders · Free to try · Delete your data anytime".
 - Sign in (/sign-in): centered column, title "Save your brand", email field and "Send me a code"; then "Check your inbox" with a 6-digit code field and "Continue". After sign-in, go to /profiles (just an empty placeholder page for now).
4. A user profile row is created for each new user, readable and editable only by that user.

This project was built with [Lovable](https://lovable.dev).

## Build with Lovable

Continue developing this project in the [Lovable editor](https://lovable.dev/projects/fcadab0b-f046-4ed3-b832-2175d0a56ad9).

- **Ship faster**: describe what you want to build and Lovable handles the code.
- **Stay in sync**: every change made in Lovable is committed straight to this repository.
- **Full ownership**: this code is yours. Push to `main` on GitHub and your changes sync back into Lovable, ready for your next prompt.

## Development

Prefer working locally? You need Node.js and npm — [install with nvm](https://github.com/nvm-sh/nvm#installing-and-updating).

```sh
git clone <this-repository-url>
cd <repository-name>
npm i
npm run dev
```
