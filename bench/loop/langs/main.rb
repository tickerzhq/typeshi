require "json"
rows, reps = JSON.parse(File.read(ARGV[0])), ARGV[1].to_i
load "./prog.rb"
raw = rows.map { |r| JSON.generate([r]) }
out = raw.map { |i| begin; JSON.generate({ "ok" => solve(JSON.parse(i)[0]) }); rescue Exception => e; JSON.generate({ "err" => e.message.to_s.scrub[0, 160] }); end }
ns = 0
reps.times { xs = raw.map { |i| JSON.parse(i)[0] }; t = Process.clock_gettime(Process::CLOCK_MONOTONIC, :nanosecond); xs.each { |x| solve(x) }; ns += Process.clock_gettime(Process::CLOCK_MONOTONIC, :nanosecond) - t }
File.write("out.json", %({"ns":#{ns},"rows":[#{out.join(",")}]}))
