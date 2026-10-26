// Owner-approved working reserve, 26 October 2026. One GiB is the owner's absolute
// stop; use the safer two-GiB reserve plus each operation's temporary/output bound.
export const LOCAL_CORPUS_DISK_RESERVE = 2 * 1024 ** 3;
