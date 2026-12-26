// Imported before anything of bench/train: its split reads the round once, when it loads. This test uses round two's.
process.env.ROUND = "2";
