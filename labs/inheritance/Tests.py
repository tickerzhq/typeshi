from score import *
for old in range(256):
    for actual in range(256):
        run(gallop,actual,old)
        assert len(run(weighted,actual,old,Counter({0:20,1:3,-5:2})))<=9
        assert len(run(binary,actual))==8
print('All 65,536 old/new pairs passed')
