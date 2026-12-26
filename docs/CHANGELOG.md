# Changelog

## 0.4.1

### Fixes from testing
- Pomodoro work and break lengths are now set per session (defaults 25 and 5). The custom values are used by the timer and the alarm.
- Practice tests can be as short as 1 minute.
- Stint time is recorded exactly, to the second, instead of rounding up to a full minute. Sessions shorter than a minute keep their real length. Displays show seconds where they matter.
- The start card shows the session name, subject and mode, instead of generic labels.
- Browser tab title is "Pitlytic".
- Settings heading simplified to "Preferences".
- Profile axes explain what each measure means, how it is calculated and what it needs.
- Pause ratios and break filters use timed sessions only. Past-logged entries are left out; total paused time still includes what you typed in.

### Timers
- Pomodoro mode: a 25-minute work block, then a 5-minute break. Alarm at each milestone.
- Practice test: a countdown to your planned time. Alarm when time is up, then overtime is shown.
- Alarm plays a short tone and vibrates where supported. Vibration works on Android Chrome only, not iOS Safari. Sound needs one earlier tap on the page, which Start already gives.

### Start gantry
- Timing now matches the F1 start: one light per second, then a random hold of 0.2 to 3.0 seconds before all go out. Previously the hold was 1.0 to 2.2 seconds.
- Settings text describes the timing accurately and no longer claims an authentic F1 countdown.

### Navigation
- Mobile bar has a "More" menu with Campaigns and Settings, so Campaigns is reachable on phones.
- While a session runs, only the Sessions screen can be opened. Other tabs show a lock until the session is finished or cancelled.

### Settings
- Background picker removed. Accent colour is the only appearance setting.

### Experiments
- Draft experiments can be edited. Running and completed experiments stay locked so results stay honest.

### Backups
- Import errors now say what went wrong, that nothing was changed, and what to check.

## 0.4.0
- Initial release.
