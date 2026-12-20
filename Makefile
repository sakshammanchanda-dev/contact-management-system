CC ?= gcc
CFLAGS ?= -Wall -Wextra -O2
SRCS = src/auth_main.c src/contact.c src/str.c

cms: $(SRCS) src/cms.h
	$(CC) $(CFLAGS) -o $@ $(SRCS)

run: cms
	./cms

test: cms
	python3 tests/test_console.py

clean:
	rm -f cms

.PHONY: run test clean
